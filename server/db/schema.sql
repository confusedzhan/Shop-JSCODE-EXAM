-- Схема базы данных магазина Shyn (MySQL 8 / MariaDB 10.6+).
-- Можно выполнить вручную во вкладке «SQL» phpMyAdmin или командой `npm run db:init`.
-- Все таблицы создаются только если их ещё нет, поэтому скрипт можно запускать повторно.

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL,
  password_hash VARCHAR(100) NOT NULL COMMENT 'bcrypt, сам пароль не хранится',
  role          ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  UNIQUE KEY uq_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id          VARCHAR(20)  NOT NULL PRIMARY KEY COMMENT 'артикул, например p-101',
  title       VARCHAR(120) NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  price       INT UNSIGNED NOT NULL COMMENT 'цена в тенге',
  rating      DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  stock       INT UNSIGNED NOT NULL DEFAULT 0,
  icon        VARCHAR(16)  NOT NULL DEFAULT '',
  image       VARCHAR(255) NULL,
  color       VARCHAR(16)  NOT NULL DEFAULT '#334155',
  description TEXT         NOT NULL,
  specs       JSON         NOT NULL,
  link        VARCHAR(255) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_products_category (category_id),
  KEY idx_products_price (price),
  KEY idx_products_rating (rating),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id VARCHAR(20)  NOT NULL,
  user_id    INT UNSIGNED NULL COMMENT 'NULL — отзыв из стартовых данных',
  author     VARCHAR(80)  NOT NULL,
  rating     TINYINT UNSIGNED NOT NULL,
  html       TEXT         NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_reviews_product (product_id, created_at),
  CONSTRAINT fk_reviews_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id     VARCHAR(16)  NOT NULL COMMENT 'номер для покупателя, например SH-4F2A9C',
  user_id       INT UNSIGNED NOT NULL,
  customer_name VARCHAR(80)  NOT NULL,
  phone         VARCHAR(20)  NOT NULL,
  city          VARCHAR(40)  NOT NULL,
  total         INT UNSIGNED NOT NULL,
  card_last4    CHAR(4)      NOT NULL COMMENT 'полный номер карты не хранится',
  status        ENUM('paid', 'shipped', 'done', 'cancelled') NOT NULL DEFAULT 'paid',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_orders_public (public_id),
  KEY idx_orders_user (user_id, created_at),
  KEY idx_orders_status (status),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  order_id   INT UNSIGNED NOT NULL,
  product_id VARCHAR(20)  NOT NULL,
  title      VARCHAR(120) NOT NULL COMMENT 'название и цена на момент покупки',
  price      INT UNSIGNED NOT NULL,
  qty        SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (order_id, product_id),
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NULL,
  action     VARCHAR(40)  NOT NULL COMMENT 'register, login, login_failed, order_created, product_updated…',
  details    JSON         NULL,
  ip         VARCHAR(45)  NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_created (created_at),
  KEY idx_audit_action (action),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
