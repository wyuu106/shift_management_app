# シフト管理システム

飲食店向けのシフト管理Webアプリです。
スタッフのシフト希望提出から、管理者のシフト作成、確定シフトの共有までをスマートフォンひとつで完結できます。

アルバイト先の店舗で実際に運用することを前提に、社員・スタッフへのヒアリングをもとに開発しています。

<p>
  <img src="images/screenshots/staff_shifts.png" width="200" alt="確定シフト（スタッフ）">
  <img src="images/screenshots/staff_shift_request.png" width="200" alt="シフト希望提出（スタッフ）">
  <img src="images/screenshots/admin_shifts.png" width="200" alt="シフト編集（管理者）">
</p>

---

## 背景

アルバイト先の店舗では、シフト管理をLINEの日程調整機能と紙で行っていました。
スタッフがLINEで希望日を提出し、社員がそれをもとにシフトを作成して紙にまとめる運用です。

この方法には次の課題がありました。

- シフト希望に備考（「17時から」など）を書けない
- 日程調整やシフトの確認のたびにトーク履歴を遡る必要がある
- 社員が紙にシフトを書き写す手間がかかる

これらを解決するため、本アプリを開発しました。

---

## 主な機能

| 利用者 | 機能 |
| --- | --- |
| 共通 | ログイン / ログアウト（JWT認証）、ユーザー登録申請 |
| スタッフ | 確定シフトの確認、シフト希望の提出（備考つき） |
| 管理者 | シフト期間と営業日の設定、希望をもとにしたシフト編集・登録、スタッフ管理、登録申請の承認 / 却下 |

---

## 画面紹介

### ログイン・新規登録

IDとパスワードでログインします。
新規登録は「申請」として管理者に送られ、管理者が承認するまでログインできません。

<table>
  <tr>
    <th>ログイン</th>
    <th>新規登録申請</th>
  </tr>
  <tr>
    <td><img src="images/screenshots/login.png" width="240" alt="ログイン画面"></td>
    <td><img src="images/screenshots/register.png" width="240" alt="新規登録申請画面"></td>
  </tr>
</table>

### スタッフ

確定したシフトをカレンダーで確認できます。日付をタップすると、その日に出勤するメンバーと備考が表示されます。
シフト希望は、出勤できる日にチェックを入れ、必要なら時間帯などの備考を添えて提出します。

<table>
  <tr>
    <th>確定シフト</th>
    <th>シフト詳細</th>
    <th>シフト希望の提出</th>
  </tr>
  <tr>
    <td><img src="images/screenshots/staff_shifts.png" width="240" alt="確定シフト画面"></td>
    <td><img src="images/screenshots/staff_shift_detail.png" width="240" alt="シフト詳細"></td>
    <td><img src="images/screenshots/staff_shift_request.png" width="240" alt="シフト希望提出画面"></td>
  </tr>
</table>

### 管理者

#### シフト編集

「希望を反映」を押すと、スタッフから届いた希望がカレンダーに反映されます。
日付をタップして出勤メンバーと備考を調整し、最後に「シフトを登録」で期間内のシフトをまとめて確定します。
出勤人数が少ない日・多い日は色で区別されるので、人手の偏りがひと目でわかります。

<table>
  <tr>
    <th>シフト編集</th>
    <th>日ごとの編集</th>
  </tr>
  <tr>
    <td><img src="images/screenshots/admin_shifts.png" width="240" alt="シフト編集画面"></td>
    <td><img src="images/screenshots/admin_shift_edit.png" width="240" alt="日ごとのシフト編集"></td>
  </tr>
</table>

#### シフト期間の設定

期間名・開始日・終了日を入力すると、期間内の日付が並びます。タップで営業日 / 休業日を切り替えられます（初期状態では日曜・水曜が休業日）。
ここで設定した期間について、スタッフがシフト希望を提出できるようになります。

<img src="images/screenshots/admin_period.png" width="240" alt="シフト期間の設定画面">

#### スタッフ管理・登録申請

「その他」メニューから、登録済みスタッフの確認・削除と、新規登録申請の承認・却下を行えます。

<table>
  <tr>
    <th>その他メニュー</th>
    <th>スタッフ管理</th>
    <th>登録申請</th>
  </tr>
  <tr>
    <td><img src="images/screenshots/admin_others.png" width="240" alt="その他メニュー"></td>
    <td><img src="images/screenshots/admin_users.png" width="240" alt="スタッフ管理画面"></td>
    <td><img src="images/screenshots/admin_user_requests.png" width="240" alt="登録申請画面"></td>
  </tr>
</table>

> 画面のスクリーンショットはすべてダミーデータで撮影しています。

---

## 技術スタック

| 分類 | 技術 | 採用理由 |
| --- | --- | --- |
| フロントエンド | React 19 / Vite / JavaScript | コンポーネント単位で画面を組め、再利用性と保守性の高いUIを作りやすいため |
| バックエンド | Python / FastAPI | 型ヒントと自動生成のAPIドキュメントにより、API開発を効率よく進められるため |
| データベース | PostgreSQL / SQLAlchemy / Alembic | 複数の利用者が同時にアクセスするWebアプリに適しているため |
| 認証 | JWT（Bearer認証） | ログイン状態をサーバーに持たずに、権限を検証できるため |
| インフラ | Vercel（フロント）/ AWS Lightsail（API・DB）/ AWS CDK | 店舗1つ・数十人規模に見合った費用で運用し、構成をコードで管理するため |

本番環境の構成と、そう決めた理由は[インフラ設計](docs/infrastructure/architecture.md)にまとめています。

---

## 工夫した点

- **スマートフォン中心の画面設計**：スタッフも社員も手元のスマホで操作する前提で、下部タブ・ボトムシート・大きめのタップ領域を採用
- **権限の分離**：管理者専用の操作はフロントの表示制御だけでなく、バックエンドでもロールを検証
- **同時編集への対策**：複数の画面から同じシフトを編集したとき、後から保存した側に競合を知らせて上書きを防止
- **データを失わない保存処理**：期間設定・希望提出・シフト登録は1つのトランザクションで行い、失敗時は全体をロールバック
- **未保存の変更の保護**：シフト編集・希望提出の途中で画面を離れようとすると警告を表示
- **責務を分けた構成**：フロントはページ / 部品 / ユーティリティ、バックエンドは router / CRUD / schema / model に分離

---

## ディレクトリ構成

```text
shift_management_app/
├── frontend/   # React（画面）
├── backend/    # FastAPI（API）、Alembic（DBマイグレーション）
├── infra/      # AWS CDK とサーバー設定スクリプト
├── docs/       # 要件・設計ドキュメント
└── images/     # READMEのスクリーンショット
```

詳細は[ディレクトリ構成](docs/architecture/directory-structure.md)を参照してください。

---

## ローカルでの起動

事前に PostgreSQL を用意し、`backend/.env` と `frontend/.env` を各ディレクトリの `.env.example` をもとに作成します（変数の説明は[要件 7章](docs/requirements/README.md)）。

```bash
# バックエンド
cd backend
pip install -r requirements.txt
alembic upgrade head
python -m scripts.create_admin --id admin --name 店長   # 初期管理者（パスワードは対話入力）
uvicorn app.main:app --reload

# フロントエンド（別のターミナルで）
cd frontend
npm install
npm run dev
```

---

## ドキュメント

要件・設計の詳細は[docs/README.md](docs/README.md)から辿れます。
