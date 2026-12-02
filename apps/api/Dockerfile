# lumina-api: Laravel 13 served by FrankenPHP (Caddy + PHP 8.4), running as a non-root user.
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --prefer-dist --no-scripts --no-autoloader

FROM dunglas/frankenphp:1-php8.4-alpine

RUN install-php-extensions pdo_pgsql pgsql intl zip opcache pcntl

ENV SERVER_NAME=:8000 \
    APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr

WORKDIR /app
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY --from=vendor /app/vendor ./vendor
COPY . .

RUN composer dump-autoload --optimize --no-dev --classmap-authoritative \
    && addgroup -S lumina && adduser -S -G lumina lumina \
    && mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chown -R lumina:lumina /app/storage /app/bootstrap/cache /data /config

USER lumina
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8000/up || exit 1

# Run migrations against the direct (non-pooled) Neon URL before starting the server.
CMD ["sh", "-c", "php artisan config:cache && php artisan route:cache && frankenphp run --config /etc/caddy/Caddyfile"]
