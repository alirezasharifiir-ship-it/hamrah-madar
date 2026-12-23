<?php
// این فایل را با نام config.php در همین پوشه کپی و یکی از دو حالت را پر کنید.
// config.php هرگز در گیت قرار نمی‌گیرد.
return [
  // حالت ۱: SQLite. مسیر باید بیرون از پوشه‌ی عمومی سایت و برای PHP قابل نوشتن باشد.
  'dsn'  => 'sqlite:/var/lib/hamrah-madar/mama.sqlite',
  'user' => null,
  'pass' => null,

  // حالت ۲: MySQL یا MariaDB
  // 'dsn'  => 'mysql:host=localhost;dbname=hamrah;charset=utf8mb4',
  // 'user' => 'hamrah',
  // 'pass' => 'رمز پایگاه داده',
];
