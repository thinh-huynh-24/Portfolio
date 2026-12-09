/**
 * Dữ liệu Portfolio 3D & Game — Chỉ cần sửa file này để cập nhật toàn bộ trang web.
 *
 * Cách thêm Ảnh & Video cho từng Project:
 * 1. Ảnh: bỏ file .webp/.svg/.jpg vào thư mục `assets/images/` rồi điền đường dẫn `./assets/images/ten-anh.webp`
 * 2. Video ngắn (< 5MB): bỏ file .mp4 vào `assets/videos/` rồi điền `type: "video", src: "./assets/videos/demo.mp4"`
 * 3. Video dài (Showreel, Gameplay HD): upload lên YouTube / Cloudinary rồi điền:
 *    - YouTube: `{ type: "youtube", youtubeId: "dQw4w9WgXcQ", poster: "./assets/images/...", caption: "..." }`
 *    - Cloudinary / MP4 link: `{ type: "video", src: "https://res.cloudinary.com/.../demo.mp4", poster: "...", caption: "..." }`
 */

export const PROFILE = {
  brandName: "thinh.huynh",
  heroGreeting: "XIN CHÀO",
  heroName: "MÌNH LÀ THỊNH",
  heroSubtitle:
    "Mình là một người đam mê sáng tạo trong lĩnh vực Game Development và 3D Design. Mình quan tâm đến việc kết hợp tư duy thiết kế, kỹ thuật và nghệ thuật để xây dựng những sản phẩm kỹ thuật số có tính thẩm mỹ và trải nghiệm riêng.",
  footerLinks: [
    {
      label: "Email",
      href: "https://mail.google.com/mail/?view=cm&fs=1&to=huynhquangthinh28@gmail.com",
      external: true,
    },
    { label: "GitHub", href: "https://github.com/thinh-huynh-24", external: true },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/thinh-hhuynh/", external: true },
  ],
};

/** Danh sách nhạc nền YouTube (có thể thêm/xóa trực tiếp khi đăng nhập Admin hoặc sửa tại đây) */
export const BGM_PLAYLIST = [
  {
    id: "bgm-1",
    title: "NieR:Automata — City Ruins (Rays of Light)",
    youtubeId: "Tx0U9UsUgpI",
  },
  {
    id: "bgm-2",
    title: "NieR:Automata — Peaceful Sleep",
    youtubeId: "OUpGltfOU10",
  },
  {
    id: "bgm-3",
    title: "Lofi Ambient — Late Night Coding & 3D",
    youtubeId: "jfKfPfyJRdk",
  },
];

/** Thông tin cá nhân phần ABOUT — Thay ảnh và thông tin thật của bạn tại đây */
export const ABOUT_INFO = {
  // Bỏ ảnh chân dung của bạn vào assets/images/ rồi đổi đường dẫn bên dưới
  photo: "./assets/images/avatar-placeholder.svg",
  // Bỏ file CV (.pdf) vào assets/cv/ rồi điền đường dẫn (hoặc tải trực tiếp trong Admin -> Sửa Thông Tin)
  cvUrl: "",
  cvFileName: "Huynh-Thinh-CV.pdf",
  rows: [
    { label: "Họ và tên", value: "Huỳnh Thịnh" },
    { label: "Lĩnh vực", value: "Game Development & 3D Design" },
    { label: "Học vấn", value: "Đại học / Chuyên ngành Thiết kế Game & Đồ họa 3D" },
    { label: "Địa điểm", value: "TP. Hồ Chí Minh, Việt Nam" },
    { label: "Email", value: "huynhquangthinh28@gmail.com" },
    { label: "Trạng thái", value: "Sẵn sàng hợp tác · Freelance & Full-time" },
  ],
  bio: "Mình tập trung kết hợp giữa tư duy mỹ thuật 3D và kỹ thuật game engine để tạo ra các mô hình chuẩn game-ready, môi trường có chiều sâu ánh sáng và trải nghiệm tương tác giàu cảm xúc.",
  skillGroups: [
    {
      title: "GAME DEVELOPMENT",
      items: [
        "Unity",
        "C#",
        "Gameplay Programming",
        "NavMesh AI",
        "Netcode for GameObjects",
        "Object Pooling",
        "Git",
      ],
    },
    {
      title: "3D ART & MODELING",
      items: [
        "Blender",
        "3D Modeling",
        "Hard-Surface Modeling",
        "3D Character Modeling",
        "UV Mapping",
        "Texturing",
      ],
    },
    {
      title: "DESIGN & OTHER TOOLS",
      items: ["Figma", "UI Design", "Visual Design"],
    },
  ],
  skills: [
    "Blender",
    "ZBrush",
    "Substance 3D Painter",
    "Unreal Engine 5",
    "Unity",
  ],
};

/** Đường hành trình công việc (Timeline) */
export const CAREER_JOURNEY = [
  {
    period: "2025 — HIỆN TẠI",
    role: "3D Artist & Indie Game Developer",
    org: "Freelance / Dự án cá nhân",
    description:
      "Thiết kế nhân vật 3D, hard-surface props, môi trường real-time trong Unreal Engine 5 & Unity và phát triển các bản prototype game độc lập.",
    current: true,
  },
  {
    period: "2024 — 2025",
    role: "3D Environment & Prop Artist",
    org: "Indie Game Team / Game Jam",
    description:
      "Xây dựng modular asset kit, tối ưu topology/UV, ánh sáng và shader cho dự án game hành động góc nhìn isometric.",
    current: false,
  },
  {
    period: "2023 — 2024",
    role: "Thực tập sinh 3D Modeling",
    org: "Studio Đồ họa / Game",
    description:
      "Tham gia quy trình High-poly → Low-poly, baking map và làm chất liệu PBR bằng Blender & Substance 3D Painter.",
    current: false,
  },
  {
    period: "2021 — 2023",
    role: "Học tập & Nền tảng 3D / Game Dev",
    org: "Tự nghiên cứu & Đại học",
    description:
      "Bắt đầu hành trình với Blender, nền tảng mỹ thuật số, lập trình game cơ bản và thực hiện các sản phẩm 3D đầu tiên.",
    current: false,
  },
];

/** Các Tab phân loại dự án (Tất cả, 3D Model, 3D Render, 2D, Game Project) */
export const PROJECT_TABS = [
  { id: "all", label: "Tất cả" },
  { id: "3d-models", label: "3D Model" },
  { id: "3d-renders", label: "3D Render" },
  { id: "2d-art", label: "2D Art" },
  { id: "game-projects", label: "Game Project" },
];

/** Danh sách dự án mẫu (hỗ trợ nhiều ảnh & video trong mỗi dự án) */
export const PROJECTS = [
  {
    id: "coral-mech-unit",
    title: "Valkyrie-04 Stylized Mech",
    tag: "3D Character · Blender",
    category: "3d-models",
    badge: "Blender · PBR",
    badgeType: "3d",
    cover: "./assets/images/project-mech.svg",
    // Nếu có video preview ngắn (< 3MB), thêm: previewVideo: "./assets/videos/mech-loop.mp4",
    subtitle: "Game-ready stylized mecha character với full rig và bộ texture 4K PBR.",
    description: [
      "Thiết kế và dựng hình nhân vật Mecha theo phong cách stylized hard-surface. Toàn bộ giáp được tách module để dễ dàng thay đổi skin và animation trong engine.",
      "Model được retopology sạch (38k tris), bake normal từ bản high-poly và xử lý chất liệu sơn nhám xước nhẹ bằng Substance 3D Painter.",
    ],
    specs: [
      { label: "Phần mềm", value: "Blender, Substance 3D" },
      { label: "Polycount", value: "38,400 Tris" },
      { label: "Texture", value: "2 × 4K PBR Maps" },
      { label: "Năm", value: "2026" },
    ],
    media: [
      {
        type: "image",
        src: "./assets/images/project-mech.svg",
        caption: "Beauty Render — Studio lighting trong Blender Cycles",
      },
      {
        type: "video-placeholder",
        poster: "./assets/images/project-mech.svg",
        caption: "360° Turntable Video (Thay link MP4 hoặc YouTube của bạn vào đây)",
      },
    ],
  },
  {
    id: "sunlit-ruins-ue5",
    title: "Mosslight Ancient Temple",
    tag: "Environment · Unreal Engine 5",
    category: "game-projects",
    badge: "Unreal Engine 5",
    badgeType: "3d",
    cover: "./assets/images/project-temple.jpg",
    subtitle: "Môi trường rừng cổ đại real-time chạy bằng Lumen & Nanite trong UE5.",
    description: [
      "Xây dựng khung cảnh đền đá phủ rêu phát sáng theo phong cách stylized fantasy. Sử dụng hệ thống modular kit gồm 24 mảnh kiến trúc và foliage tự tối ưu LOD.",
      "Tập trung vào sự tương phản giữa ánh nắng ấm xuyên tán cây và ánh sáng đèn lồng ma thuật để dẫn mắt người chơi về cổng đền trung tâm.",
    ],
    specs: [
      { label: "Engine", value: "Unreal Engine 5.4" },
      { label: "Lighting", value: "Lumen Real-time" },
      { label: "Performance", value: "60 FPS @ 1440p" },
      { label: "Năm", value: "2026" },
    ],
    media: [
      {
        type: "image",
        src: "./assets/images/project-temple.jpg",
        caption: "Main Shot — Real-time viewport capture trong UE5",
      },
      {
        type: "video-placeholder",
        poster: "./assets/images/project-temple.jpg",
        caption: "Camera Flythrough Video (Gắn file MP4 hoặc YouTube ID trong js/data.js)",
      },
    ],
  },
  {
    id: "crystal-crypt-rpg",
    title: "Crystal Crypt — Action RPG",
    tag: "Indie Game · Unity",
    category: "game-projects",
    badge: "Video Gameplay",
    badgeType: "video",
    cover: "./assets/images/project-rpg.svg",
    subtitle: "Prototype game hành động góc nhìn isometric với hệ thống chiến đấu và VFX ánh sáng.",
    description: [
      "Tự tay dựng toàn bộ 3D dungeon tileset, nhân vật hiệp sĩ, boss slime và hiệu ứng chém kiếm (VFX shader) bằng Unity URP.",
      "Tối ưu ánh sáng real-time kết hợp baked lightmap để màn chơi vừa rực rỡ vừa chạy mượt trên nhiều cấu hình.",
    ],
    specs: [
      { label: "Engine", value: "Unity URP" },
      { label: "Vai trò", value: "3D Art, Level & VFX" },
      { label: "Thể loại", value: "Isometric Action RPG" },
      { label: "Năm", value: "2026" },
    ],
    media: [
      {
        type: "video-placeholder",
        poster: "./assets/images/project-rpg.svg",
        caption: "Gameplay Demo 60fps (Gắn video gameplay MP4 hoặc YouTube của bạn)",
      },
      {
        type: "image",
        src: "./assets/images/project-rpg.svg",
        caption: "In-game Screenshot — Boss Arena Lighting & Shader",
      },
    ],
  },
  {
    id: "pulse-scanner-prop",
    title: "MK-II Tactical Field Scanner",
    tag: "Hard-Surface Prop · Game Asset",
    category: "3d-models",
    badge: "Hard-Surface 3D",
    badgeType: "3d",
    cover: "./assets/images/project-prop.jpg",
    subtitle: "Prop cầm tay sci-fi góc nhìn thứ nhất (FPS) tối ưu cho game hành động.",
    description: [
      "Tập trung vào thiết kế công nghiệp sắc nét với chất liệu gốm trắng mờ, titan phay xước và màn hình phát sáng cyan.",
      "Tối ưu UV packing đạt texel density đồng đều, đảm bảo chi tiết nút bấm và chữ in vẫn sắc nét khi cầm sát camera FPS.",
    ],
    specs: [
      { label: "Phần mềm", value: "Blender, Marmoset" },
      { label: "Polycount", value: "7,200 Tris" },
      { label: "Texture", value: "1 × 2K PBR Set" },
      { label: "Năm", value: "2025" },
    ],
    media: [
      {
        type: "image",
        src: "./assets/images/project-prop.jpg",
        caption: "Hero Render — Marmoset Toolbag 4",
      },
    ],
  },
  {
    id: "neon-drift-reel",
    title: "Cyber Drift — 3D Motion Reel",
    tag: "Animation & Lighting · Showreel",
    category: "3d-models",
    badge: "Video Showreel",
    badgeType: "video",
    cover: "./assets/images/project-reel.svg",
    subtitle: "Video animation ngắn thử nghiệm chuyển động xe, camera tracking và ánh sáng đồ họa.",
    description: [
      "Dự án cá nhân kết hợp mô hình xe retro-futuristic với phong cách ánh sáng tương phản mạnh (vàng acid & than chì).",
      "Thực hiện rigging bánh xe, hệ thống treo, hiệu ứng vệt sáng neon và compositing ngay trong Blender.",
    ],
    specs: [
      { label: "Phần mềm", value: "Blender, After Effects" },
      { label: "Thời lượng", value: "0:45 · 60 FPS" },
      { label: "Render", value: "Eevee Next / Cycles" },
      { label: "Năm", value: "2026" },
    ],
    media: [
      {
        type: "video-placeholder",
        poster: "./assets/images/project-reel.svg",
        caption: "Full Motion Video (Dán link YouTube hoặc MP4 từ Cloudinary vào js/data.js)",
      },
      {
        type: "image",
        src: "./assets/images/project-reel.svg",
        caption: "Key Frame — Lighting & Color Grading",
      },
    ],
  },
  {
    id: "skyward-windmill-island",
    title: "Skyward Mill — Cozy Diorama",
    tag: "Stylized Game Scene · Diorama",
    category: "game-projects",
    badge: "Stylized 3D",
    badgeType: "3d",
    cover: "./assets/images/project-island.svg",
    subtitle: "Đảo bay phong cách cozy indie với cối xay gió chuyển động và thác nước shader.",
    description: [
      "Dựng hòn đảo lơ lửng theo phong cách low-poly stylized ấm áp, sử dụng hand-painted texture kết hợp shader nước chảy và mây bồng bềnh.",
      "Thiết kế như một màn hình menu tương tác (interactive title screen) có thể xoay camera 360° trực tiếp trong game.",
    ],
    specs: [
      { label: "Phần mềm", value: "Blender, Unity" },
      { label: "Phong cách", value: "Stylized / Hand-painted" },
      { label: "Polycount", value: "22,000 Tris" },
      { label: "Năm", value: "2025" },
    ],
    media: [
      {
        type: "image",
        src: "./assets/images/project-island.svg",
        caption: "Daylight Render — Stylized Diorama",
      },
      {
        type: "video-placeholder",
        poster: "./assets/images/project-island.svg",
        caption: "Interactive Menu Loop Video",
      },
    ],
  },
];
