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

  // سقف حجم کل پایگاه داده (مگابایت). آن را کمتر از فضای آزاد هاست بگذارید.
  'max_mb' => 2000,
  // حساب‌هایی که این تعداد روز استفاده نشده‌اند پاک می‌شوند. صفر یعنی هیچ‌وقت.
  'idle_days' => 730,

  // شماره‌ی حساب مدیر (اختیاری). فقط همین حساب در صفحه‌ی «پلان‌ها» تعداد درخواست‌های «خبرم کن» را می‌بیند.
  // اول با این شماره در اپ حساب بسازید، بعد آن را اینجا بنویسید.
  // 'owner' => '09xxxxxxxxx',

  // تأیید شماره با پیامک (اختیاری، پیش از عرضه‌ی عمومی لازم است). تا وقتی این بخش نباشد، شماره بررسی نمی‌شود.
  // نمونه برای کاوه‌نگار با قالب «verify». برای سرویس دیگر فقط نشانی و پارامترها را عوض کنید.
  // 'sms' => function (string $phone, string $code): bool {
  //   $u = 'https://api.kavenegar.com/v1/' . 'کلید API' . '/verify/lookup.json?' . http_build_query(['receptor' => '0' . substr($phone, 2), 'token' => $code, 'template' => 'verify']);
  //   $r = json_decode((string)@file_get_contents($u, false, stream_context_create(['http' => ['timeout' => 10]])), true);
  //   return ($r['return']['status'] ?? 0) === 200;
  // },
];
