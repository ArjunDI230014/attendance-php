<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/core/auth.php';
attendanceRequireLogin();
require __DIR__ . '/../views/home.php';
