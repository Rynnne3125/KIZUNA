# 🚀 HƯỚNG DẪN DEPLOY VÀ VẬN HÀNH DỰ ÁN KIZUNA TRÊN AWS EC2

Tài liệu này lưu lại toàn bộ quy trình thiết lập, vận hành và cập nhật hệ thống Kizuna (Frontend React Vite + Backend Spring Boot Java 21) chạy bằng Docker trên máy chủ AWS EC2.

---

## 📌 1. Thông Tin Máy Chủ Hiện Tại

* **Nhà cung cấp:** AWS EC2 (Ubuntu 24.04 LTS)
* **Public IP cố định (Elastic IP):** `15.135.17.96`
* **User đăng nhập:** `ubuntu`
* **File khóa bí mật (SSH Key):** Lưu bên ngoài repository (ví dụ `~/.ssh/kizuna-key.pem`, **không bao giờ** commit vào Git)
* **Tên miền chính thức (HTTPS Bảo mật):** `https://kizuna-thanhphongit.duckdns.org`
* **Tự động chuyển hướng:** Mọi truy cập HTTP `http://kizuna-thanhphongit.duckdns.org` tự động chuyển sang `https://...`
* **GitHub Repository:** `https://github.com/Rynnne3125/KIZUNA.git` (Nhánh: `develop`)

---

## 🔑 2. Cách Thiết Lập Khóa Mới & Kết Nối Vào Máy Chủ

1. **Lưu khóa `.pem` mới ngoài repository** (ví dụ `C:\Users\<USER>\.ssh\kizuna-key.pem`) và phân quyền chỉ đọc cho user hiện tại trên Windows PowerShell:
   ```powershell
   New-Item -ItemType Directory -Force -Path "$HOME\.ssh" | Out-Null
   Move-Item "$HOME\Downloads\<ten-file-key-moi>.pem" "$HOME\.ssh\kizuna-key.pem"
   icacls.exe "$HOME\.ssh\kizuna-key.pem" /reset
   icacls.exe "$HOME\.ssh\kizuna-key.pem" /grant:r "$($env:USERNAME):(R)"
   icacls.exe "$HOME\.ssh\kizuna-key.pem" /inheritance:r
   ```

2. **Cập nhật Public Key trên EC2 đang chạy (quan trọng):** Việc xóa Key Pair trên AWS Console **không tự xóa public key cũ** trong `/home/ubuntu/.ssh/authorized_keys` của instance đang chạy. Hãy trích xuất public key từ file `.pem` mới rồi cập nhật qua **AWS Console → EC2 → Connect → EC2 Instance Connect**:
   ```powershell
   # Chạy trên máy cá nhân để lấy chuỗi public key (ssh-rsa ... hoặc ssh-ed25519 ...)
   ssh-keygen -y -f "$HOME\.ssh\kizuna-key.pem"
   ```
   Sau đó trong phiên EC2 Instance Connect trên máy chủ (`ubuntu@...`), ghi đè `~/.ssh/authorized_keys` bằng đúng chuỗi public key mới để vô hiệu hóa hoàn toàn khóa cũ:
   ```bash
   echo "<CHUOI_PUBLIC_KEY_MOI>" > ~/.ssh/authorized_keys
   chmod 600 ~/.ssh/authorized_keys
   ```

3. **Kết nối SSH từ PowerShell:**
   ```powershell
   ssh -i "$HOME\.ssh\kizuna-key.pem" ubuntu@15.135.17.96
   ```

---

## 🛠️ 3. Cài Đặt Ban Đầu Trên Máy Chủ EC2 (Chỉ làm 1 lần khi mới tạo máy ảo)

Sau khi SSH vào máy chủ (`ubuntu@...:~$`), chạy lần lượt:

### Bước 3.1: Tạo 2GB Swap (Tránh tràn RAM trên máy ảo Free Tier)
```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### Bước 3.2: Cài Docker & Docker Compose
```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
sudo usermod -aG docker $USER
newgrp docker
```

### Bước 3.3: Tải Code & Khởi Động Dự Án
```bash
git clone -b develop https://github.com/Rynnne3125/KIZUNA.git
cd KIZUNA
docker compose up -d --build
```

---

## 🔄 4. Quy Trình Cập Nhật Website Mỗi Khi Sửa Code (Hàng Ngày)

Sau này khi bạn sửa code trên máy tính cá nhân, bạn **không cần gõ lệnh `npm` hay `gradle`** nữa:

### Tại máy tính của bạn:
Commit và đẩy code lên GitHub:
```powershell
git add .
git commit -m "Cập nhật tính năng mới"
git push origin develop
```

### Tại máy chủ EC2 (qua SSH):
Cập nhật code và tự động build lại:
```bash
cd KIZUNA
git pull
docker compose up -d --build
```
*Chỉ mất khoảng 1 phút, hệ thống sẽ tự build lại và cập nhật website mà không làm gián đoạn người dùng.*

---

## 📋 5. Các Lệnh Quản Lý Docker Thường Dùng Trên EC2

* **Xem các container đang chạy:**
  ```bash
  docker compose ps
  ```
* **Xem nhật ký (logs) của Backend Spring Boot:**
  ```bash
  docker compose logs -f backend
  ```
* **Xem nhật ký (logs) của Frontend Nginx:**
  ```bash
  docker compose logs -f frontend
  ```
* **Khởi động lại toàn bộ hệ thống:**
  ```bash
  docker compose restart
  ```
* **Dừng toàn bộ hệ thống:**
  ```bash
  docker compose down
  ```

---

## 🌐 6. Gắn Tên Miền Tùy Chỉnh (Ví dụ: `kizuna.thanhphong.it`)

Khi bạn đã sở hữu tên miền, chỉ cần:
1. Vào trang quản trị DNS của tên miền.
2. Thêm **bản ghi A**:
   * **Host/Name:** `kizuna` (hoặc `@` nếu là domain gốc)
   * **Value/IP:** `15.135.17.96`
3. Cài đặt SSL miễn phí (HTTPS) bằng Certbot:
   ```bash
   sudo apt install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d kizuna.thanhphong.it
   ```
