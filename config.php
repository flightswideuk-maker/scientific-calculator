<?php
// Database connection settings. You can also set these as environment variables.
// For production, keep credentials in environment variables rather than committing them.
return [
    'host' => getenv('DB_HOST') ?: '127.0.0.1',
    'name' => getenv('DB_NAME') ?: 'scientific_calculator',
    'user' => getenv('DB_USER') ?: 'root',
    'pass' => getenv('DB_PASS') ?: '',
    'charset' => 'utf8mb4',
];
