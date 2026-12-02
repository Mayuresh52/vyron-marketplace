import re

# One definition of "a valid phone number", shared by the member API and the
# bulk import, so the two can never disagree.
PHONE_PATTERN = re.compile(r"^\+?\d{7,15}$")
_SEPARATORS = re.compile(r"[\s\-()]")


def clean_phone(value):
    """Remove spaces, dashes and brackets: '98765 43210' becomes '9876543210'."""
    return _SEPARATORS.sub("", value)