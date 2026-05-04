# 🚀 Hướng dẫn Deploy Affiliate Video lên VPS (Docker)

## Yêu cầu hệ thống

| Thành phần | Yêu cầu tối thiểu |
|---|---|
| **OS** | Ubuntu 22.04+ / Debian 12+ |
| **RAM** | 1 GB (khuyến nghị 2 GB) |
| **Disk** | 10 GB |
| **Docker** | 24.0+ |
| **Docker Compose** | v2.20+ |

---

## Bước 1: Cài đặt Docker trên VPS

SSH vào VPS:

```bash
ssh root@YOUR_VPS_IP
```

Cài Docker & Docker Compose:

```bash
# Cập nhật hệ thống
sudo apt update && sudo apt upgrade -y

# Cài Docker
curl -fsSL https://get.docker.com | sh

# Thêm user hiện tại vào group docker (tránh dùng sudo)
sudo usermod -aG docker $USER

# Kiểm tra
docker --version
docker compose version
```

> [!NOTE]
> Sau khi thêm user vào group docker, logout rồi login lại để có hiệu lực.

---

## Bước 2: Clone source code lên VPS

```bash
# Tạo thư mục project
mkdir -p /opt/apps && cd /opt/apps

# Clone repo (thay bằng URL repo của bạn)
git clone https://github.com/YOUR_USERNAME/affiliate-video.git
cd affiliate-video
```

Hoặc nếu không dùng Git, upload bằng `scp` từ máy local:

```bash
# Chạy từ máy local (Windows PowerShell)
scp -r D:\Projects\Tools\affiliate-video root@YOUR_VPS_IP:/opt/apps/affiliate-video
```

---

## Bước 3: Cấu hình Environment Variables

```bash
cd /opt/apps/affiliate-video

# Tạo file .env từ template
cp .env.example .env

# Chỉnh sửa file .env
nano .env
```

Điền đầy đủ các biến:

```env
# Google Cloud Project
GOOGLE_CLOUD_PROJECT="your-gcp-project-id"
GOOGLE_CLOUD_LOCATION="us-central1"

# Gemini API Key
GEMINI_API_KEY="your-gemini-api-key"

# Service Account (để backend gọi Vertex AI)
GOOGLE_CLIENT_EMAIL="your-sa@your-project.iam.gserviceaccount.com"
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY_HERE\n-----END PRIVATE KEY-----\n"
```

> [!IMPORTANT]
> Với `GOOGLE_PRIVATE_KEY`, copy nguyên chuỗi từ file JSON của Service Account. Thay các ký tự xuống dòng thật bằng `\n`.

---

## Bước 4: Tạo thư mục data (cho SQLite persistence)

```bash
mkdir -p /opt/apps/affiliate-video/data
```

---

## Bước 5: Build & Run với Docker Compose

```bash
cd /opt/apps/affiliate-video

# Build image & start container
docker compose up -d --build

# Kiểm tra container đang chạy
docker compose ps

# Xem logs
docker compose logs -f affiliate-video
```

> [!TIP]
> Lần build đầu sẽ mất 2-5 phút. Các lần sau sẽ nhanh hơn nhờ Docker layer caching.

Kiểm tra app hoạt động:

```bash
curl http://localhost:3000
```

---

## Bước 6: Cấu hình Nginx Reverse Proxy (khuyến nghị)

Cài Nginx:

```bash
sudo apt install nginx -y
```

Tạo config:

```bash
sudo nano /etc/nginx/sites-available/affiliate-video
```

Nội dung:

```nginx
server {
    listen 80;
    server_name your-domain.com;  # Thay bằng domain của bạn

    # Giới hạn upload size (cho upload ảnh/video)
    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Timeout cho AI generation (có thể mất lâu)
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }
}
```

Kích hoạt:

```bash
sudo ln -s /etc/nginx/sites-available/affiliate-video /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## Bước 7: Cài SSL với Certbot (HTTPS)

```bash
# Cài Certbot
sudo apt install certbot python3-certbot-nginx -y

# Lấy certificate (thay domain)
sudo certbot --nginx -d your-domain.com

# Auto-renew đã được cài tự động
sudo certbot renew --dry-run
```

> [!WARNING]
> Hãy trỏ DNS A record của domain về IP VPS trước khi chạy Certbot.

---

## Bước 8: Kiểm tra hoạt động

Mở trình duyệt và truy cập:

```
https://your-domain.com
```

Kiểm tra API:

```bash
curl https://your-domain.com/api/creative-projects
```

---

## 🔄 Cập nhật khi có code mới

```bash
cd /opt/apps/affiliate-video

# Pull code mới
git pull origin main

# Rebuild & restart
docker compose up -d --build

# Xem logs
docker compose logs -f
```

---

## 🛠️ Các lệnh quản lý thường dùng

| Lệnh | Mô tả |
|---|---|
| `docker compose ps` | Xem trạng thái container |
| `docker compose logs -f` | Xem logs realtime |
| `docker compose restart` | Restart container |
| `docker compose down` | Dừng & xóa container |
| `docker compose up -d --build` | Rebuild & start lại |
| `docker exec -it affiliate-video sh` | Vào trong container |

---

## 📦 Backup Database

SQLite database được lưu tại `/opt/apps/affiliate-video/data/database.sqlite`.

```bash
# Backup
cp /opt/apps/affiliate-video/data/database.sqlite /opt/apps/affiliate-video/data/database.sqlite.bak

# Hoặc backup ra ngoài
scp root@YOUR_VPS_IP:/opt/apps/affiliate-video/data/database.sqlite ./backup/
```

> [!CAUTION]
> Nếu chạy `docker compose down -v`, Docker sẽ xóa volumes. Database sẽ mất nếu chỉ mount volume, không backup.

---

## 🐛 Xử lý sự cố

### Container không start được

```bash
# Xem log lỗi
docker compose logs affiliate-video

# Kiểm tra .env đã cấu hình đúng chưa
cat .env
```

### Lỗi kết nối Vertex AI

- Kiểm tra `GOOGLE_CLOUD_PROJECT` và `GOOGLE_CLIENT_EMAIL` đúng chưa
- Kiểm tra `GOOGLE_PRIVATE_KEY` đã escape `\n` đúng chưa
- Kiểm tra Service Account có quyền `Vertex AI User` trên GCP

### Port 3000 bị chiếm

```bash
# Đổi port trong docker-compose.yml hoặc dùng biến PORT
PORT=3001 docker compose up -d
```

### Hết dung lượng disk

```bash
# Dọn Docker cache
docker system prune -a

# Kiểm tra dung lượng
df -h
```

---

## 📋 Tóm tắt quy trình

```mermaid
flowchart TD
    A[SSH vào VPS] --> B[Cài Docker]
    B --> C[Clone source code]
    C --> D[Tạo file .env]
    D --> E[docker compose up -d --build]
    E --> F{Test http://IP:3000}
    F -->|OK| G[Cấu hình Nginx reverse proxy]
    G --> H[Cài SSL với Certbot]
    H --> I[✅ Live tại https://domain.com]
    F -->|Lỗi| J[Xem docker compose logs]
    J --> D
```
