#!/bin/bash

# SSL Certificate Generation Script for Financial AI App
# This script generates self-signed certificates for development/staging
# For production, replace with certificates from a Certificate Authority (Let's Encrypt, etc.)

set -e

SSL_DIR="/etc/nginx/ssl"
DOMAIN="your-domain.com"
COUNTRY="US"
STATE="State"
CITY="City"
ORGANIZATION="Your Organization"
ORG_UNIT="IT Department"
EMAIL="admin@your-domain.com"

# Create SSL directory if it doesn't exist
mkdir -p $SSL_DIR

echo "Generating SSL certificates for $DOMAIN..."

# Generate private key
openssl genpkey -algorithm RSA -out $SSL_DIR/key.pem -pkeyopt rsa_keygen_bits:2048

# Generate certificate signing request
openssl req -new -key $SSL_DIR/key.pem -out $SSL_DIR/cert.csr -subj "/C=$COUNTRY/ST=$STATE/L=$CITY/O=$ORGANIZATION/OU=$ORG_UNIT/CN=$DOMAIN/emailAddress=$EMAIL"

# Generate self-signed certificate
openssl x509 -req -days 365 -in $SSL_DIR/cert.csr -signkey $SSL_DIR/key.pem -out $SSL_DIR/cert.pem

# Create certificate chain (for self-signed, just copy the cert)
cp $SSL_DIR/cert.pem $SSL_DIR/chain.pem

# Set proper permissions
chmod 600 $SSL_DIR/key.pem
chmod 644 $SSL_DIR/cert.pem
chmod 644 $SSL_DIR/chain.pem
chmod 644 $SSL_DIR/cert.csr

echo "SSL certificates generated successfully!"
echo "Private key: $SSL_DIR/key.pem"
echo "Certificate: $SSL_DIR/cert.pem"
echo "Chain: $SSL_DIR/chain.pem"
echo ""
echo "For production, replace these self-signed certificates with certificates from a trusted CA."
echo "Recommended: Use Let's Encrypt with certbot for free SSL certificates."
echo ""
echo "Let's Encrypt setup command:"
echo "certbot --nginx -d $DOMAIN -d www.$DOMAIN"