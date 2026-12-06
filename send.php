<?php
/**
 * МАРТА — приём заявок с сайта → Telegram-бот и/или почта.
 * Токен бота и адреса хранятся ТОЛЬКО на сервере: в send-config.php (см. send-config.sample.php)
 * или в переменных окружения MARTA_TG_TOKEN, MARTA_TG_CHAT, MARTA_MAIL_TO.
 */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function out(int $code, array $data): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['ok' => false, 'error' => 'method']);

$cfg = is_file(__DIR__ . '/send-config.php') ? require __DIR__ . '/send-config.php' : [];
$tgToken = $cfg['tg_token'] ?? getenv('MARTA_TG_TOKEN') ?: '';
$tgChat  = $cfg['tg_chat']  ?? getenv('MARTA_TG_CHAT')  ?: '';
$mailTo  = $cfg['mail_to']  ?? getenv('MARTA_MAIL_TO')  ?: '';
$mailFrom = $cfg['mail_from'] ?? ('no-reply@' . preg_replace('/^www\./', '', $_SERVER['HTTP_HOST'] ?? 'localhost'));

// антиспам: скрытое поле и простой лимит по IP (1 заявка в 20 секунд)
if (!empty($_POST['website'])) out(200, ['ok' => true]);
$ip = $_SERVER['REMOTE_ADDR'] ?? '0';
$lock = sys_get_temp_dir() . '/marta_' . md5($ip);
if (is_file($lock) && time() - filemtime($lock) < 20) out(429, ['ok' => false, 'error' => 'too_often']);
@touch($lock);

function field(string $k, int $max = 300): string {
    $v = trim((string)($_POST[$k] ?? ''));
    $v = preg_replace('/[\x00-\x1F\x7F]/u', ' ', $v);
    return mb_substr($v, 0, $max);
}

$digits = preg_replace('/\D/', '', field('phone'));
if (strlen($digits) === 11 && $digits[0] === '8') $digits = '7' . substr($digits, 1);
if (!preg_match('/^7\d{10}$/', $digits)) out(422, ['ok' => false, 'error' => 'phone']);
$phone = sprintf('+7 (%s) %s-%s-%s', substr($digits, 1, 3), substr($digits, 4, 3), substr($digits, 7, 2), substr($digits, 9, 2));

$forms = ['final' => 'Заявка на расчёт (блок «Заявка»)', 'call' => 'Заказ звонка', 'wholesale' => 'Оптовый прайс'];
$form = field('form', 20);
$title = $forms[$form] ?? 'Заявка с сайта';

$rows = [
    'Имя'      => field('name', 100),
    'Телефон'  => $phone,
    'Город'    => field('city', 100),
    'Компания' => field('company', 150),
    'Объём'    => field('volume', 200),
    'Квиз'     => field('quiz', 1500),
];
$utm = [];
foreach (['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as $k) {
    if (field($k) !== '') $utm[] = $k . '=' . field($k, 150);
}
if ($utm) $rows['UTM'] = implode(', ', $utm);
$rows['Страница'] = field('page', 300);

$text = "🔔 " . $title . "\n";
foreach ($rows as $k => $v) if ($v !== '') $text .= "\n<b>" . $k . ":</b> " . htmlspecialchars($v, ENT_QUOTES, 'UTF-8');

$sent = false;

if ($tgToken && $tgChat) {
    $ch = curl_init('https://api.telegram.org/bot' . $tgToken . '/sendMessage');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query(['chat_id' => $tgChat, 'text' => $text, 'parse_mode' => 'HTML', 'disable_web_page_preview' => 1]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
    ]);
    $res = curl_exec($ch);
    $sent = $res && (json_decode($res, true)['ok'] ?? false);
    curl_close($ch);
}

if ($mailTo) {
    $plain = strip_tags(str_replace('<b>', '', $text));
    $headers = "From: МАРТА <{$mailFrom}>\r\nContent-Type: text/plain; charset=UTF-8\r\n";
    $sent = mail($mailTo, '=?UTF-8?B?' . base64_encode($title) . '?=', html_entity_decode($plain, ENT_QUOTES, 'UTF-8'), $headers) || $sent;
}

if (!$sent) out(500, ['ok' => false, 'error' => 'delivery']);
out(200, ['ok' => true]);
