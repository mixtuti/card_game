勝利時の専用表情差し替え用ディレクトリです。
既存のアイコンで勝利演出を行います。喜び表情の画像は今回未制作です。
専用画像を追加したい場合、例えば hetao-win.webp をここに置き、
js/mobile-ui.js の VICTORY_IMAGES を以下のように編集します。
const VICTORY_IMAGES={hetao:"assets/reactions/hetao-win.webp"};
iconキーは js/config.js の各キャラ定義と同一にしてください。
