"""Errors that carry meaning for the caller of a use case."""


class DomainError(Exception):
    """A rule of the domain was broken by the request."""


class NotFoundError(DomainError):
    """The requested thing does not exist."""


class NotAllowedError(DomainError):
    """The caller may not do this."""
