CREATE DATABASE IF NOT EXISTS scientific_calculator
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE scientific_calculator;

CREATE TABLE IF NOT EXISTS calculations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  expression VARCHAR(512) NOT NULL,
  result VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_calculations_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
