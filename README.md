# CalcLab — Scientific Calculator

A responsive scientific calculator built with HTML, CSS, and vanilla JavaScript. A small PHP API stores calculation history in MySQL.

## Features

- Arithmetic: addition, subtraction, multiplication, division, and modulo.
- Scientific functions: `sin`, `cos`, `tan`, inverse trig functions, `sqrt`, `ln`, `log`, `abs`, and `exp`.
- Constants: π and e; previous answer (`ANS`).
- Powers, factorials, parentheses, and implicit multiplication (for example `2π` or `3(4+1)`).
- Degree/radian angle mode.
- Keyboard support: numbers, operators, Enter, Backspace, and Escape.
- Last 50 calculations saved in MySQL; click a history item to reload its expression.
- Expression parsing is implemented in JavaScript without `eval()`.

## Requirements

- PHP 8.1+ with PDO MySQL enabled.
- MySQL 5.7+ or MariaDB with InnoDB support.
- A web server configured to run PHP (Apache, Nginx + PHP-FPM, or PHP's built-in development server).

## Setup

1. Copy the `scientific-calculator` folder into your PHP web root. For example, with XAMPP, place it inside `htdocs`.
2. Create the database and table by importing `schema.sql` in phpMyAdmin or by running:

   ```bash
   mysql -u root -p < schema.sql
   ```

3. Configure the connection in `config.php`, or set the environment variables `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASS` for the PHP process.
4. Open the project through the PHP web server, for example:

   ```text
   http://localhost/scientific-calculator/
   ```

   Do not open `index.html` directly with a `file://` URL. The browser needs PHP at `api.php` for saved history.

## Quick local test with PHP's built-in server

From this folder, run:

```bash
php -S 127.0.0.1:8000
```

Then visit `http://127.0.0.1:8000/`.

## Database configuration example

For a local XAMPP installation, the defaults in `config.php` are often suitable (`127.0.0.1`, database `scientific_calculator`, user `root`, empty password). Use the credentials configured on your own MySQL server.

## API

- `GET api.php` — returns the latest 50 calculations.
- `POST api.php` — stores `{ "expression": "sin(30)", "result": "0.5" }`.
- `DELETE api.php` — clears all saved calculations.

The PHP API uses PDO prepared statements and returns JSON. For a public deployment, put the calculator behind your own authentication and add request throttling / authorization to the history endpoints so one visitor cannot view or delete another visitor's data. The included history table is shared by all visitors using the same installation.
