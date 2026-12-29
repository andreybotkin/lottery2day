"""Who may play. Thai law allows the sale of lottery tickets only to people of this age."""

from datetime import date

ADULT_AGE = 20


def is_adult(born_on: date, on: date) -> bool:
    """Whether somebody has reached the age by the given day."""
    return (on.year - born_on.year, on.month, on.day) >= (ADULT_AGE, born_on.month, born_on.day)
