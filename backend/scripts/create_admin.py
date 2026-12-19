"""Create the blog administrator account.

Usage (from the backend directory):
    uv run python -m scripts.create_admin --username arya

Inside Docker:
    docker compose run --rm backend python -m scripts.create_admin --username arya
"""

import argparse
import getpass
import sys

from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.core.db import engine
from app.core.security import hash_password
from app.models import User

MIN_USERNAME_LENGTH = 4
MIN_PASSWORD_LENGTH = 4


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="create_admin",
        description="Create the blog administrator account.",
    )
    parser.add_argument("--username", required=True, help="Login username (unique).")
    parser.add_argument(
        "--display-name",
        help="Author display name shown on posts (defaults to username).",
    )
    parser.add_argument("--email", help="Optional contact email (unique).")
    parser.add_argument("--bio", help="Optional author bio.")
    parser.add_argument(
        "--password",
        help="Password (prompted securely when omitted).",
    )
    return parser


def read_password(password: str | None) -> str:
    if password is not None:
        return password
    first = getpass.getpass("Password: ")
    second = getpass.getpass("Confirm password: ")
    if first != second:
        raise SystemExit("Error: passwords do not match.")
    return first


def validate(args: argparse.Namespace, password: str) -> None:
    username = args.username.strip()
    display_name = (args.display_name or "").strip() or username
    if not username:
        raise SystemExit("Error: --username must not be empty.")
    if len(username) < MIN_USERNAME_LENGTH:
        raise SystemExit(
            f"Error: --username must be at least {MIN_USERNAME_LENGTH} characters."
        )
    if len(username) > 50:
        raise SystemExit("Error: --username must be at most 50 characters.")
    if len(display_name) > 100:
        raise SystemExit("Error: --display-name must be at most 100 characters.")
    if args.email is not None:
        if len(args.email) > 255:
            raise SystemExit("Error: --email must be at most 255 characters.")
        if "@" not in args.email:
            raise SystemExit("Error: --email must look like an email address.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise SystemExit(
            f"Error: password must be at least {MIN_PASSWORD_LENGTH} characters."
        )
    if len(password) < 8:
        print(
            "Warning: short password accepted for development; "
            "use at least 8 characters outside local development.",
            file=sys.stderr,
        )


def create_admin(
    *,
    username: str,
    password: str,
    display_name: str | None = None,
    email: str | None = None,
    bio: str | None = None,
) -> User:
    username = username.strip()
    display_name = (display_name or "").strip() or username
    email = email.strip() if email else None
    with Session(engine) as session:
        if session.exec(select(User).where(User.username == username)).first():
            raise ValueError(f"username {username!r} already exists")
        if email is not None and session.exec(
            select(User).where(User.email == email)
        ).first():
            raise ValueError(f"email {email!r} already exists")
        user = User(
            username=username,
            email=email,
            password_hash=hash_password(password),
            display_name=display_name,
            bio=bio,
            is_active=True,
        )
        session.add(user)
        try:
            session.commit()
        except IntegrityError as exc:
            session.rollback()
            raise ValueError("username or email already exists") from exc
        session.refresh(user)
        return user


def main(argv: list[str] | None = None) -> None:
    parser = build_parser()
    args = parser.parse_args(argv)
    password = read_password(args.password)
    validate(args, password)
    try:
        user = create_admin(
            username=args.username,
            password=password,
            display_name=args.display_name,
            email=args.email,
            bio=args.bio,
        )
    except ValueError as exc:
        raise SystemExit(f"Error: {exc}") from exc
    print(f"Created admin account {user.username!r} ({user.id}).")


if __name__ == "__main__":
    main()
