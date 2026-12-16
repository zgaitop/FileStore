-- User password salt and login lockout fields
ALTER TABLE users ADD COLUMN password_salt TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN locked_until TEXT;
