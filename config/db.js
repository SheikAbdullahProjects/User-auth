import mysql from "mysql2/promise";

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
  connectionLimit: 10,
  waitForConnections: true,
  queueLimit: 0,
});

(async () => {
  try {
    const con = await pool.getConnection();
    console.log("Database is connected successfully");
    con.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT PRIMARY KEY AUTO_INCREMENT,
                username VARCHAR(100) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                verifyOpt VARCHAR(100) DEFAULT '',
                verifyOptExpireAt DATETIME DEFAULT NULL,
                is_verified BOOLEAN DEFAULT FALSE,
                resetOpt VARCHAR(100) DEFAULT '',
                resetOptExpireAt DATETIME DEFAULT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
            `);
    pool.releaseConnection(con);
  } catch (error) {
    console.error(error.message);
    console.log("Failed to connect");
  }
})();
