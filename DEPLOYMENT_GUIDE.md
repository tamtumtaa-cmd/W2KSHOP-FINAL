# W2KSHOP Deployment & Security Guide

## Pre-Deployment Checklist

### 1. Admin Panel Security

#### Update Credentials
Before deploying, you **MUST** change the default admin credentials:

1. Open `admin/.env`
2. Change the default credentials:
   ```
   ADMIN_USER=your_secure_username
   ADMIN_PASS=your_very_secure_password_here
   ```

**Password Requirements:**
- At least 12 characters long
- Mix of uppercase and lowercase letters
- Include numbers and special characters
- Never use common words or personal information
- Example: `Secure@Pass2024!W2K`

#### Install Dependencies
```bash
cd admin
npm install
```

This will install:
- `dotenv` - Environment variable management
- `express-rate-limit` - Brute force protection (max 5 login attempts per 15 minutes)

### 2. Email Configuration

The contact form sends emails to:
```javascript
ladoshonia@gmail.com
```

If you need to change this, edit `script.js` line 123.

### 3. Contact Form

The contact form uses **FormSubmit.co** (free service, no backend needed). 
- No need to configure anything
- Emails are sent automatically
- Check spam folder if emails don't arrive

### 4. Security Features Enabled

✅ **HTTP Security Headers**
- X-Content-Type-Options
- X-Frame-Options (prevents clickjacking)
- X-XSS-Protection
- Strict-Transport-Security (HSTS)

✅ **Brute Force Protection**
- Max 5 login attempts per 15 minutes per IP
- Rate limiting on admin panel access

✅ **Environment Variables**
- Sensitive data stored in `.env` (not in code)
- `.env` is NOT committed to version control

### 5. HTTPS/SSL Setup

**IMPORTANT FOR PRODUCTION:**

When deploying to a public server, you MUST use HTTPS:

1. **Option A: Let's Encrypt (Free)**
   ```bash
   sudo apt-get install certbot python3-certbot-nginx
   sudo certbot certonly --standalone -d yourdomain.com
   ```

2. **Option B: Hosting Provider SSL**
   - Most hosting providers offer free SSL certificates
   - Enable automatic renewal

3. **Update Node.js for HTTPS:**
   Create a new file `admin/server-https.js` or use a reverse proxy like Nginx.

### 6. Production Environment

Set environment variables on your server:
```bash
export NODE_ENV=production
export ADMIN_USER=your_username
export ADMIN_PASS=your_password
export PORT=3000
```

Or use a process manager like **PM2**:
```bash
npm install -g pm2
pm2 start admin/server.js --name "w2kshop"
pm2 save
pm2 startup
```

### 7. Backup Your Data

Regularly backup:
- `data/content.json` - All project/exhibition data
- `items/` directory - All uploaded photos
- `.env` file - Credentials (keep safe!)

### 8. Website Structure

**Public Directories** (served to everyone):
- `/` - Main website
- `/pages/` - About, Contact, Exhibitions
- `/projects/` - Individual project pages
- `/items/` - Project images and photos

**Protected Area** (admin only):
- `/admin/` - Admin panel (requires authentication)

**API Endpoints** (backend):
- `/api/content` - Get all projects/exhibitions
- `/api/upload` - Upload files
- `/api/add-project` - Create new project
- `/api/add-project-photo` - Add photos to project
- `/api/delete-project-photo` - Delete photos
- `/api/reorder-project-photos` - Reorder photos
- (Similar for exhibitions)

### 9. File Upload Limits

Default limit: 50MB per file

If you need to change, edit `admin/server.js` line 12:
```javascript
app.use(bodyParser.json({ limit: '50mb' }));
```

### 10. Monitoring & Maintenance

**Check Logs Regularly:**
```bash
pm2 logs w2kshop
```

**Monitor Disk Space:**
- Images in `items/` can accumulate over time
- Periodically clean old/unused photos

**Update Dependencies:**
```bash
cd admin
npm update
```

---

## Startup Instructions

### Development (Local)
```bash
cd admin
npm install
node server.js
```

Then visit: `http://localhost:3000`
- Admin Panel: `http://localhost:3000/admin/`
- Public Site: `http://localhost:3000/`

### Production (Server)
```bash
# Using PM2 (recommended)
pm2 start admin/server.js --name "w2kshop"

# Or manually
cd admin && NODE_ENV=production npm start
```

---

## Common Issues

### "Too many login attempts"
- Wait 15 minutes or restart the app
- This is a security feature

### Images not uploading
- Check `items/uploads/` directory exists
- Ensure write permissions: `chmod 755 items/`

### Email not sending
- Check spam folder first
- Verify email address in `script.js`

### Port 3000 in use
Change port in `.env`:
```
PORT=3001
```

---

## Support

For issues, check:
1. `.env` file is correctly configured
2. Dependencies installed: `npm install`
3. Node.js version: `node --version` (should be 14+)
4. Port not in use: `lsof -i :3000`

---

**Last Updated:** January 21, 2026
**Version:** 1.0.0
