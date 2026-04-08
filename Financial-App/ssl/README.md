# SSL/TLS Certificate Configuration

This directory contains SSL/TLS certificate configuration for the Financial AI App production deployment.

## Quick Start

### For Development/Staging (Self-Signed Certificates)

1. Run the SSL generation script:
```bash
./generate-ssl.sh
```

This will create:
- `key.pem` - Private key
- `cert.pem` - Self-signed certificate
- `chain.pem` - Certificate chain
- `cert.csr` - Certificate signing request

### For Production (Let's Encrypt)

1. Install certbot:
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install certbot python3-certbot-nginx

# CentOS/RHEL
sudo yum install certbot python3-certbot-nginx
```

2. Obtain certificates:
```bash
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

3. Update nginx configuration with proper domain names
4. Test SSL configuration:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

## Certificate Management

### Automatic Renewal (Let's Encrypt)

Add to crontab for automatic renewal:
```bash
sudo crontab -e
```

Add the following line:
```
0 12 * * * /usr/bin/certbot renew --quiet
```

### Manual Certificate Installation

If you have certificates from a commercial CA:

1. Copy your certificates to this directory:
   - `key.pem` - Your private key
   - `cert.pem` - Your domain certificate
   - `chain.pem` - Intermediate certificate chain

2. Set proper permissions:
```bash
chmod 600 key.pem
chmod 644 cert.pem
chmod 644 chain.pem
```

3. Update nginx configuration and restart

## Security Best Practices

1. **Private Key Security**
   - Keep private keys secure and never share them
   - Use strong permissions (600) on private key files
   - Consider using hardware security modules (HSM) for production

2. **Certificate Validation**
   - Verify certificate chain is complete
   - Test SSL configuration with SSL Labs test
   - Monitor certificate expiration dates

3. **Configuration**
   - Use TLS 1.2 and 1.3 only
   - Disable weak ciphers
   - Enable HSTS headers
   - Configure proper OCSP stapling

## Testing SSL Configuration

### Online Tools
- [SSL Labs Server Test](https://www.ssllabs.com/ssltest/)
- [Mozilla SSL Configuration Generator](https://ssl-config.mozilla.org/)

### Command Line Testing
```bash
# Test certificate chain
openssl s_client -connect your-domain.com:443 -servername your-domain.com

# Check certificate expiration
openssl x509 -in cert.pem -text -noout | grep "Not After"

# Verify certificate against private key
openssl x509 -noout -modulus -in cert.pem | openssl md5
openssl rsa -noout -modulus -in key.pem | openssl md5
```

## Troubleshooting

### Common Issues

1. **Certificate Chain Incomplete**
   - Ensure chain.pem contains all intermediate certificates
   - Order should be: your certificate, then intermediate(s)

2. **Private Key Mismatch**
   - Verify certificate and private key match using modulus check above

3. **Permission Errors**
   - Ensure nginx user can read certificate files
   - Private key should be readable only by root/nginx

### Nginx SSL Test
```bash
# Test nginx configuration
sudo nginx -t

# Check SSL is working
curl -I https://your-domain.com
```

## Files in this Directory

- `generate-ssl.sh` - Script to generate self-signed certificates
- `README.md` - This documentation file
- `key.pem` - Private key (generated)
- `cert.pem` - SSL certificate (generated)
- `chain.pem` - Certificate chain (generated)
- `cert.csr` - Certificate signing request (generated)

## Docker Integration

The docker-compose.production.yml file mounts this directory to the nginx container:
```yaml
volumes:
  - ./ssl:/etc/nginx/ssl
```

Ensure certificates are present before starting the production stack.