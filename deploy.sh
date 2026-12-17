#!/usr/bin/env bash
# Chạy trên VPS trong checkout /var/www/teacher_management_fe.
set -Eeuo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
[[ -f .env ]] || { printf 'Thiếu file .env cho production.\n' >&2; exit 1; }
[[ "$(git branch --show-current)" == main ]] || { printf 'Checkout phải ở nhánh main.\n' >&2; exit 1; }

# Giữ nguyên bản đang phục vụ nếu cập nhật dependency hoặc build thất bại.
git pull --ff-only origin main
lock_hash="$(git hash-object package-lock.json)"
installed_hash=''
if [[ -f node_modules/.tmfe-lock-hash ]]; then
  installed_hash="$(cat node_modules/.tmfe-lock-hash)"
fi
if [[ "$installed_hash" != "$lock_hash" ]]; then
  # Cài bằng pnpm (store dùng chung, tiết kiệm dung lượng); package-lock.json vẫn là nguồn chuẩn
  pnpm import
  pnpm install --frozen-lockfile --allow-build=esbuild --allow-build=canvas --config.strict-dep-builds=false
  printf '%s\n' "$lock_hash" > node_modules/.tmfe-lock-hash
fi

npm run build -- --outDir dist.new --emptyOutDir
[[ -s dist.new/index.html ]] || { printf 'Build thiếu dist.new/index.html.\n' >&2; exit 1; }

rm -rf -- dist
mv -- dist.new dist
printf 'Đã triển khai %s\n' "$(git rev-parse --short HEAD)"
