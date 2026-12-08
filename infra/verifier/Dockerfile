FROM concordium/credential-verification-service:0.3.1 AS upstream

FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=upstream /usr/local/bin/credential-verification-service /usr/local/bin/credential-verification-service
COPY start.sh /usr/local/bin/start.sh
RUN chmod +x /usr/local/bin/start.sh
ENV SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt
EXPOSE 8000 8001
CMD ["/usr/local/bin/start.sh"]
