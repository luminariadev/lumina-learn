# lumina-engine: multi-stage Rust build, slim non-root runtime.
FROM rust:1-bookworm AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY src ./src
COPY tests ./tests
RUN cargo build --release --locked --bin lumina-engine

FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates libssl3 curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home /nonexistent --shell /usr/sbin/nologin lumina

COPY --from=build /src/target/release/lumina-engine /usr/local/bin/lumina-engine

ENV ENGINE_BIND=0.0.0.0:8090 \
    RUST_LOG=lumina_engine=info,tower_http=info

USER lumina
EXPOSE 8090

HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD curl -fsS http://127.0.0.1:8090/health || exit 1

ENTRYPOINT ["/usr/local/bin/lumina-engine"]
