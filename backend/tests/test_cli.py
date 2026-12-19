# SPDX-FileCopyrightText: 2026 Leshawn Rice and the OpenLingo contributors
# SPDX-License-Identifier: MIT
"""Operator CLI for administrator accounts."""

import io

import pytest
from sqlalchemy import select

from app import cli
from app.core.security import verify_password
from app.models.user import User
from app.schemas.auth import RegisterRequest

PASSWORD = "Admin1234!@"


def request(**overrides) -> RegisterRequest:
    values = {
        "username": "operator",
        "email": "operator@example.com",
        "password": PASSWORD,
        "native_language": "en",
    }
    return RegisterRequest(**(values | overrides))


async def test_create_admin_is_verified_admin_with_hashed_password(db_session):
    user = await cli.create_admin(db_session, request())
    stored = await db_session.scalar(select(User).where(User.id == user.id))
    assert stored.role == "admin"
    assert stored.is_verified is True
    assert stored.hashed_password != PASSWORD
    assert verify_password(PASSWORD, stored.hashed_password)


async def test_create_admin_refuses_existing_username_or_email(db_session):
    await cli.create_admin(db_session, request())
    for duplicate in (request(email="other@example.com"), request(username="other")):
        with pytest.raises(cli.CommandError, match="already exists"):
            await cli.create_admin(db_session, duplicate)


async def test_promote_and_demote_keep_one_admin(db_session):
    await cli.create_admin(db_session, request())
    await cli.create_admin(db_session, request(username="second", email="second@example.com"))
    assert (await cli.set_role(db_session, "second", "user")).role == "user"
    with pytest.raises(cli.CommandError, match="last administrator"):
        await cli.set_role(db_session, "operator", "user")
    assert (await cli.set_role(db_session, "second", "admin")).role == "admin"
    with pytest.raises(cli.CommandError, match="No account"):
        await cli.set_role(db_session, "missing", "admin")


def test_password_is_read_from_stdin_or_confirmed_prompt(monkeypatch):
    monkeypatch.setattr("sys.stdin", io.StringIO(f"{PASSWORD}\n"))
    assert cli.read_password(from_stdin=True) == PASSWORD
    answers = iter([PASSWORD, "different"])
    monkeypatch.setattr(cli.getpass, "getpass", lambda _prompt: next(answers))
    with pytest.raises(cli.CommandError, match="do not match"):
        cli.read_password(from_stdin=False)


def test_password_is_never_an_argument():
    with pytest.raises(SystemExit):
        cli.build_parser().parse_args(
            ["create-admin", "--username", "a", "--email", "a@example.com", "--password", "x"]
        )


def test_weak_password_is_rejected_without_traceback(monkeypatch, capsys):
    monkeypatch.setattr("sys.stdin", io.StringIO("weak\n"))
    code = cli.main(
        ["create-admin", "--username", "op", "--email", "op@example.com", "--password-stdin"]
    )
    assert code == 1
    assert "Invalid account details" in capsys.readouterr().err
