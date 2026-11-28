# RelayGrid 上線與 Devpost 交件超白話步驟（台灣時間 2027/1/12 00:00 截止）

這份專案已經**全部寫完、也跑過本機驗證**，你只需要做下面 **4 個純點按鈕／複製貼上的步驟** 就能完成報名交件！

---

## 步驟 1：先到 Devpost 按 Join Hackathon（1 分鐘）
1. 打開比賽頁面：<https://cognizant-agenticweb.devpost.com/>
2. 登入你的 Devpost 帳號，點右上角或頁面上的 **Join hackathon** 完成報名。

---

## 步驟 2：把 `relaygrid` 推上 GitHub 並開啟免費網址（3 分鐘）
比賽規定需要一個「公開的 GitHub Repo 網址」和一個「不用付費就能直接點開玩的公開網站網址」。用 **GitHub Pages** 免費 1 分鐘就搞定：

1. 登入 GitHub（<https://github.com>），點右上角 `+` ➔ **New repository**：
   - Repository name 填：`relaygrid`
   - 選 **Public**（一定要公開！）
   - 按 **Create repository**。
2. 打開 Windows **命令提示字元（cmd）**（注意不要用 PowerShell），依序貼上執行下面指令（把 `你的GitHub帳號` 換成你的帳號名稱）：
   ```cmd
   cd /d C:\Users\Ivan\Desktop\黑客松\relaygrid
   git init
   git add .
   git commit -m "feat: RelayGrid Open Agentic Web emergency mutual-aid hub"
   git branch -M main
   git remote add origin https://github.com/你的GitHub帳號/relaygrid.git
   git push -u origin main
   ```
3. 回到 GitHub 的 `relaygrid` 頁面：
   - 點上方 **Settings** ➔ 左側選單 **Pages**
   - Source 選 **Deploy from a branch**
   - Branch 選 **main**、資料夾選 **/ (root)**，按 **Save**。
4. 等約 1 分鐘重新整理，頁面最上方會出現你的公開網址：
   `https://你的GitHub帳號.github.io/relaygrid/`
   （點進去測試一下，按「Typhoon Power Outage」➔「Run Agentic Dispatch」，確定能跑出綠色的同意卡與領取碼！）

---

## 步驟 3：錄製 1 分 45 秒的螢幕示範影片並上傳 YouTube（5 分鐘）
> ⚠️ **比賽硬性規定**：影片長度**必須小於 2 分鐘**（超過 2 分鐘的部分評審不會看），且要看到網頁在瀏覽器跑起來＋有你講解（英文配音，照念即可）。

1. 按 Windows 內建錄影快捷鍵 `Win + G`（或用 OBS / Loom）對著 `https://你的GitHub帳號.github.io/relaygrid/` 錄影。
2. 照著 `DEMO_VIDEO_SCRIPT.md` 裡的英文台詞邊念邊點滑鼠（總長約 1 分 45 秒）。
3. 上傳到 YouTube（設為 **Public 公開** 或 **Unlisted 不公開**，**絕對不要設 Private 私人**，否則評審看不到！）。

---

## 步驟 4：填寫 Devpost 交件表單（2 分鐘）
1. 回到 <https://cognizant-agenticweb.devpost.com/> 點 **Enter a submission**。
2. 打開資料夾裡的 **`DEVPOST_SUBMISSION_EN.md`**，把每個欄位直接複製貼上：
   - **Project name / Tagline / Story**：直接照貼 `DEVPOST_SUBMISSION_EN.md`。
   - **Try it out links**：貼上你的 GitHub Pages 公開網址 `https://你的GitHub帳號.github.io/relaygrid/`。
   - **GitHub Repository**：貼上 `https://github.com/你的GitHub帳號/relaygrid`。
   - **Video demo link**：貼上你的 YouTube 網址。
   - **Screenshots**：可以順手截 2～3 張圖（例如：Consent Gate 同意卡畫面、3 個確認碼畫面、Spec Validator 綠燈 PASS 畫面）上傳上去。
3. 勾選同意規則、通過人機驗證，按下 **Submit project**！

---

### （選配）想在本機自己先試玩看看？
打開命令提示字元 `cmd` 貼上這兩行：
```cmd
cd /d C:\Users\Ivan\Desktop\黑客松\relaygrid
npm start
```
然後用瀏覽器打開：`http://127.0.0.1:5179/` 就可以玩了（按 `Ctrl + C` 關閉）。
