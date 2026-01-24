#!/bin/bash

# 一時的にwranglerを起動してデータベースを初期化
npx wrangler pages dev dist --d1=webapp-production --local --port 3001 &
WRANGLER_PID=$!

# wranglerが起動するまで待機
sleep 5

# データベースにSQLを実行
cat migrations/0001_initial_schema.sql | npx wrangler d1 execute webapp-production --local

# wranglerを停止
kill $WRANGLER_PID

echo "Database initialized successfully"
