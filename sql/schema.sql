CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  avatar VARCHAR(500) DEFAULT NULL,
  points INT NOT NULL DEFAULT 100,
  referrer_id VARCHAR(64) DEFAULT NULL,
  is_admin TINYINT(1) NOT NULL DEFAULT 0,
  is_premium TINYINT(1) NOT NULL DEFAULT 0,
  package_id VARCHAR(64) NOT NULL DEFAULT 'free',
  custom_categories_json JSON DEFAULT NULL,
  login_attempts INT NOT NULL DEFAULT 0,
  is_locked TINYINT(1) NOT NULL DEFAULT 0,
  email_code VARCHAR(16) DEFAULT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  CONSTRAINT fk_users_referrer FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS works (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  username VARCHAR(100) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  html LONGTEXT NOT NULL,
  background TEXT,
  share_slug VARCHAR(64) NOT NULL UNIQUE,
  views INT NOT NULL DEFAULT 0,
  clicks INT NOT NULL DEFAULT 0,
  is_market TINYINT(1) NOT NULL DEFAULT 0,
  market_status VARCHAR(32) NOT NULL DEFAULT 'private',
  review_reason TEXT,
  category VARCHAR(100) DEFAULT '其他',
  category_id VARCHAR(64) DEFAULT NULL,
  recommended TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  CONSTRAINT fk_works_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS point_logs (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  username VARCHAR(100) NOT NULL,
  type VARCHAR(64) NOT NULL,
  amount INT NOT NULL,
  description TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_point_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS referrals (
  id VARCHAR(64) PRIMARY KEY,
  inviter_id VARCHAR(64) NOT NULL,
  invitee_id VARCHAR(64) NOT NULL,
  invitee_name VARCHAR(100) NOT NULL,
  invitee_email VARCHAR(150) NOT NULL,
  points_earned INT NOT NULL DEFAULT 30,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_referrals_inviter FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_referrals_invitee FOREIGN KEY (invitee_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS system_config (
  id TINYINT PRIMARY KEY,
  initial_points INT NOT NULL DEFAULT 100,
  page_gen_points_cost INT NOT NULL DEFAULT 20,
  image_gen_points_cost INT NOT NULL DEFAULT 15,
  invite_reward_points INT NOT NULL DEFAULT 30,
  publish_work_reward_points INT NOT NULL DEFAULT 0,
  submit_template_review_cost INT NOT NULL DEFAULT 0,
  template_approved_reward_points INT NOT NULL DEFAULT 5,
  market_template_use_cost INT NOT NULL DEFAULT 0,
  categories_json JSON DEFAULT NULL,
  ai_provider_name VARCHAR(64) NOT NULL DEFAULT 'DeepSeek',
  ai_protocol VARCHAR(32) NOT NULL DEFAULT 'openai',
  ai_base_url VARCHAR(255) DEFAULT NULL,
  ai_api_key TEXT DEFAULT NULL,
  ai_model VARCHAR(128) DEFAULT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS packages (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  original_price DECIMAL(10,2) DEFAULT NULL,
  billing VARCHAR(32) NOT NULL,
  points INT NOT NULL DEFAULT 0,
  badge VARCHAR(64) DEFAULT NULL,
  is_premium TINYINT(1) NOT NULL DEFAULT 0,
  is_recommended TINYINT(1) NOT NULL DEFAULT 0,
  features_json JSON NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions (
  token VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_user_id (user_id),
  INDEX idx_sessions_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS work_review_logs (
  id VARCHAR(64) PRIMARY KEY,
  work_id VARCHAR(64) NOT NULL,
  work_title VARCHAR(200) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  username VARCHAR(100) NOT NULL,
  action VARCHAR(32) NOT NULL,
  reason TEXT,
  admin_user_id VARCHAR(64),
  admin_username VARCHAR(100),
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_review_logs_work FOREIGN KEY (work_id) REFERENCES works(id) ON DELETE CASCADE,
  CONSTRAINT fk_review_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_review_logs_work_id (work_id),
  INDEX idx_review_logs_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS forbidden_words (
  id INT AUTO_INCREMENT PRIMARY KEY,
  word VARCHAR(120) NOT NULL,
  category VARCHAR(32) NOT NULL DEFAULT 'other',
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_word (word),
  INDEX idx_fw_category (category),
  INDEX idx_fw_enabled (is_enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
