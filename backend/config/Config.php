<?php

declare(strict_types=1);

/**
 * Settings lookup: PHP constants, then environment variables, then backend/.env.
 *
 * backend/.env is optional and never committed (see backend/.env.example).
 * It lets each laptop or server keep its own settings, such as DB_CONNECTION
 * or AI_INTERNAL_KEY, without typing them on the command line.
 */
final class Config
{
    /** The warung's local time (WIB). All dates and times use this zone. */
    public const TIMEZONE = 'Asia/Jakarta';

    private static ?array $fileValues = null;

    /** Offset of TIMEZONE from UTC in seconds (WIB: 25200). */
    public static function utcOffsetSeconds(): int
    {
        return (new DateTimeZone(self::TIMEZONE))->getOffset(new DateTimeImmutable('now'));
    }

    /** Offset of TIMEZONE in MySQL's format (WIB: +07:00). */
    public static function utcOffset(): string
    {
        $seconds = self::utcOffsetSeconds();
        $sign = $seconds < 0 ? '-' : '+';
        $seconds = abs($seconds);
        return sprintf('%s%02d:%02d', $sign, intdiv($seconds, 3600), intdiv($seconds % 3600, 60));
    }

    public static function get(string $key, string $default = ''): string
    {
        if (defined($key)) {
            return (string) constant($key);
        }
        $env = getenv($key);
        if ($env !== false && $env !== '') {
            return (string) $env;
        }
        if (isset($_ENV[$key]) && $_ENV[$key] !== '') {
            return (string) $_ENV[$key];
        }
        $fileValue = self::fileValues()[$key] ?? '';
        return $fileValue !== '' ? $fileValue : $default;
    }

    public static function int(string $key, int $default): int
    {
        $value = trim(self::get($key));
        return preg_match('/^-?\d+$/', $value) === 1 ? (int) $value : $default;
    }

    /** @return array<string, string> */
    private static function fileValues(): array
    {
        if (self::$fileValues !== null) {
            return self::$fileValues;
        }
        self::$fileValues = [];

        $path = dirname(__DIR__) . '/.env';
        $lines = is_file($path) ? file($path, FILE_IGNORE_NEW_LINES) : false;
        foreach ($lines ?: [] as $index => $line) {
            if ($index === 0) {
                $line = preg_replace('/^\xEF\xBB\xBF/', '', $line) ?? $line; // BOM from Notepad
            }
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) {
                continue;
            }
            [$name, $value] = explode('=', $line, 2);
            $name = trim($name);
            $value = trim($value);
            $quote = $value[0] ?? '';
            if (($quote === '"' || $quote === "'") && strlen($value) >= 2 && str_ends_with($value, $quote)) {
                $value = substr($value, 1, -1);
            }
            if ($name !== '') {
                self::$fileValues[$name] = $value;
            }
        }

        return self::$fileValues;
    }
}
