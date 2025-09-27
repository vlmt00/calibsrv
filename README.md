# CivetWeb Real-time Sine Wave Display

リアルタイムサイン波表示システム - CivetWebを使用したC++ベースのWebサーバー

## 概要

このプロジェクトは、CivetWebライブラリを使用してリアルタイムでサイン波を生成・表示するWebアプリケーションです。ブラウザから振幅とオフセットをリアルタイムで調整できます。

## 機能

- **リアルタイムサイン波生成**: 10ms周期（100Hz）でサイン波データを生成
- **Webインターフェース**: Chart.jsを使用したリアルタイムグラフ表示
- **パラメータ調整**: ブラウザから振幅とオフセットを動的に変更
- **高精度表示**: 10秒間の固定時間窓での波形表示
- **マルチスレッド対応**: スレッドセーフなデータ管理

## 技術仕様

### サーバー側
- **言語**: C++11
- **Webサーバー**: CivetWeb
- **データ生成**: 10ms周期（1Hz サイン波）
- **データ保持**: 1000ポイント（10秒分）

### クライアント側
- **フロントエンド**: HTML5 + JavaScript
- **グラフライブラリ**: Chart.js
- **更新周期**: 500ms
- **表示範囲**: 10秒固定窓

## ビルドと実行

### 前提条件
- C++11対応コンパイラ（g++、clang++など）
- make
- インターネット接続（Chart.js CDN用）

### ビルド
```bash
make
```

### 実行
```bash
./calibsrv
```

サーバーが起動したら、ブラウザで `http://localhost:8080` にアクセスしてください。

## API エンドポイント

| メソッド | エンドポイント | 説明 |
|---------|---------------|------|
| GET | `/` | メインのHTMLインターフェース |
| GET | `/api/sinewave` | サイン波データ（JSON） |
| POST | `/api/parameters` | 振幅・オフセット更新 |
| GET | `/api/status` | サーバー状態確認 |

## ファイル構成

```
calibsrv/
├── main.cpp           # メインプログラム
├── CivetServer.cpp    # CivetServer実装
├── CivetServer.h      # CivetServerヘッダー
├── civetweb.c         # CivetWebコア実装
├── civetweb.h         # CivetWebヘッダー
├── index.html         # Webインターフェース
├── Makefile          # ビルド設定
└── README.md         # このファイル
```

## 使用方法

1. サーバーを起動
2. ブラウザで `http://localhost:8080` にアクセス
3. 振幅（Amplitude）とオフセット（Offset）の値を調整
4. "Update Parameters" ボタンをクリックして変更を適用
5. リアルタイムでサイン波の変化を確認

## ライセンス

このプロジェクトはMITライセンスの下で公開されています。

## 作成者

[あなたの名前] - CivetWebを用いた適合インターフェース実装