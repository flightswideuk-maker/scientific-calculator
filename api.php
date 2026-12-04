<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo = require __DIR__ . '/db.php';
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET') {
        $statement = $pdo->query(
            'SELECT id, expression, result, created_at
             FROM calculations
             ORDER BY id DESC
             LIMIT 50'
        );
        respond(200, ['success' => true, 'history' => $statement->fetchAll()]);
    }

    if ($method === 'POST') {
        $rawBody = file_get_contents('php://input');
        $body = json_decode($rawBody ?: '', true);
        if (!is_array($body)) {
            respond(400, ['success' => false, 'message' => 'Request body must be valid JSON.']);
        }

        $expressionValue = $body['expression'] ?? null;
        $resultValue = $body['result'] ?? null;
        if (!is_string($expressionValue) || !(is_string($resultValue) || is_int($resultValue) || is_float($resultValue))) {
            respond(422, ['success' => false, 'message' => 'Expression and result must be strings or numeric values.']);
        }
        $expression = trim($expressionValue);
        $result = trim((string)$resultValue);

        if ($expression === '' || strlen($expression) > 512) {
            respond(422, ['success' => false, 'message' => 'Expression is required and must be 512 characters or fewer.']);
        }
        if ($result === '' || strlen($result) > 64 || !is_numeric($result) || !is_finite((float)$result)) {
            respond(422, ['success' => false, 'message' => 'A valid finite numeric result is required.']);
        }

        $insert = $pdo->prepare(
            'INSERT INTO calculations (expression, result) VALUES (:expression, :result)'
        );
        $insert->execute(['expression' => $expression, 'result' => $result]);

        $statement = $pdo->query(
            'SELECT id, expression, result, created_at
             FROM calculations
             ORDER BY id DESC
             LIMIT 50'
        );
        respond(201, ['success' => true, 'history' => $statement->fetchAll()]);
    }

    if ($method === 'DELETE') {
        $pdo->exec('DELETE FROM calculations');
        respond(200, ['success' => true, 'message' => 'Calculation history cleared.']);
    }

    header('Allow: GET, POST, DELETE');
    respond(405, ['success' => false, 'message' => 'Method not allowed.']);
} catch (Throwable $error) {
    // Avoid exposing connection details, SQL, or server paths to the browser.
    error_log('Calculator API error: ' . $error->getMessage());
    respond(500, ['success' => false, 'message' => 'Database connection or query failed. Check the PHP server log and database settings.']);
}
