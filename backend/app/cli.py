# SPDX-FileCopyrightText: 2026 Leshawn Rice and the OpenLingo contributors
# SPDX-License-Identifier: MIT
"""Operator commands for account administration.

Run inside the backend container, for example:

    docker compose exec backend python -m app.cli create-admin --username alice --email a@example.com
    docker compose exec backend python -m app.cli promote alice
    docker compose exec backend python -m app.cli demote alice

Passwords are read from an interactive prompt, or from standard input with --password-stdin.
They are never accepted as arguments or environment variables, so they stay out of shell
history, process listings, and container configuration.
"""

from __future__ import annotations

import argparse
import asyncio
import getpass
import sys

from pydantic import ValidationError
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models.user import User
from app.schemas.auth import RegisterRequest


class CommandError(Exception):
    """A user-facing failure; printed without a traceback."""


def read_password(from_stdin: bool) -> str:
    if from_stdin:
        password = sys.stdin.readline().rstrip("\r\n")
        if not password:
            raise CommandError("No password received on standard input.")
        return password
    password = getpass.getpass("Password: ")
    if password != getpass.getpass("Repeat password: "):
        raise CommandError("Passwords do not match.")
    return password


async def create_admin(db: AsyncSession, data: RegisterRequest) -> User:
    taken = await db.scalar(
        select(User.id).where(or_(User.username == data.username, User.email == data.email))
    )
    if taken is not None:
        raise CommandError("An account with that username or email already exists. Use promote.")
    user = User(
        username=data.username,
        email=data.email,
        display_name=data.display_name or data.username,
        hashed_password=hash_password(data.password),
        native_language=data.native_language,
        target_language=data.target_language,
        role="admin",
        is_active=True,
        # The operator vouches for this address; no verification email is needed.
        is_verified=True,
    )
    db.add(user)
    await db.commit()
    return user


async def set_role(db: AsyncSession, username: str, role: str) -> User:
    user = await db.scalar(select(User).where(User.username == username).with_for_update())
    if user is None:
        raise CommandError(f"No account named {username!r}.")
    if role == "user" and user.role == "admin":
        admins = await db.scalar(select(func.count(User.id)).where(User.role == "admin"))
        if admins <= 1:
            raise CommandError("Refusing to demote the last administrator.")
    user.role = role
    await db.commit()
    return user


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="python -m app.cli", description=__doc__.splitlines()[0])
    commands = parser.add_subparsers(dest="command", required=True)

    create = commands.add_parser("create-admin", help="Create a new administrator account.")
    create.add_argument("--username", required=True)
    create.add_argument("--email", required=True)
    create.add_argument("--display-name")
    create.add_argument("--native-language", default="en", help="Interface/native language code.")
    create.add_argument("--target-language", default="en-GB", help="Default study language.")
    create.add_argument(
        "--password-stdin", action="store_true", help="Read the password from standard input."
    )

    for name, help_text in (
        ("promote", "Grant administrator access to an existing account."),
        ("demote", "Revoke administrator access from an account."),
    ):
        command = commands.add_parser(name, help=help_text)
        command.add_argument("username")
    return parser


async def run(args: argparse.Namespace) -> str:
    if args.command == "create-admin":
        try:
            data = RegisterRequest(
                username=args.username,
                email=args.email,
                password=read_password(args.password_stdin),
                display_name=args.display_name,
                native_language=args.native_language,
                target_language=args.target_language,
            )
        except ValidationError as exc:
            details = "; ".join(f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors())
            raise CommandError(f"Invalid account details: {details}") from None
        async with AsyncSessionLocal() as db:
            user = await create_admin(db, data)
        return f"Created administrator {user.username!r}."
    role = "admin" if args.command == "promote" else "user"
    async with AsyncSessionLocal() as db:
        user = await set_role(db, args.username, role)
    return (
        f"{user.username!r} is now {'an administrator' if role == 'admin' else 'a regular user'}."
    )


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        print(asyncio.run(run(args)))
    except CommandError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
