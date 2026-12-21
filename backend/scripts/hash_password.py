"""Print a bcrypt hash for OWNER_PASSWORD_HASH.

Usage: python scripts/hash_password.py 'my strong password'
"""

import getpass
import sys

import bcrypt

pw = sys.argv[1] if len(sys.argv) > 1 else getpass.getpass("Password: ")
print(bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode())
