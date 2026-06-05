# 100万円消耗戦 v2_online

## 目的
GitHub Pages + Firebase Realtime Database 無料枠で、複数台iPhoneから部屋ID対戦できる版です。

## 重要
この版は `firebase-config.js` の設定が必要です。
設定前に開くと「Firebase設定値を貼り付けてください」と表示されます。

## Firebase設定手順
1. Firebase Consoleを開く
2. プロジェクトを作成
3. Webアプリを追加
4. SDK設定と構成から `firebaseConfig` をコピー
5. Realtime Databaseを作成
6. ロケーションを選択
7. テストモードで開始
8. `firebase-config.js` の中身を自分の設定値へ置き換える
9. `databaseURL` が入っていることを確認
10. 必要に応じて `firebase-rules.json` の内容を Realtime Database のルールに貼り付ける

## GitHub Pages更新
このフォルダ内のファイルをすべて既存リポジトリへ上書きアップロードしてください。

## 遊び方
1. A側のiPhoneで「部屋を作る」
2. 表示された部屋IDをB側へ伝える
3. B側のiPhoneで部屋IDを入力して参加
4. A/Bがそれぞれ提示
5. 両者の提示が揃うと自動判定
6. 先に3勝した側が勝利

## 注意
ログインなし方式のため、部屋IDを知っている人は参加・操作できます。
身内で遊ぶ用途を想定しています。
