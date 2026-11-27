<h1 align="center">VYN</h1>
<p align="center">
  <strong>Discover. Collect. Create.</strong>
  <br />
  An open-source visual discovery and creative workspace.
</p>

<p align="center">
  <a href="https://github.com/lelixn/vyn/stargazers"><img src="https://img.shields.io/github/stars/lelixn/vyn?style=flat-square&color=111111" /></a>
  <a href="https://github.com/lelixn/vyn/issues"><img src="https://img.shields.io/github/issues/lelixn/vyn?style=flat-square" /></a>
  <a href="https://github.com/lelixn/vyn/blob/main/LICENSE"><img src="https://img.shields.io/github/license/lelixn/vyn?style=flat-square" /></a>
  <img src="https://img.shields.io/badge/status-building-black?style=flat-square" />
</p>

---

**VYN** is a visual discovery platform built for people who collect ideas, explore aesthetics and turn inspiration into something of their own.

Discover references. Build moodboards. Extract colours. Create stickers. Remix visuals on a canvas.

No account required to explore or create.

## `~/what-is-vyn`

| Studio | What it does |
|---|---|
| Explore | Discover visual inspiration from across the web |
| Collections | Save and organize references |
| Canvas | Arrange images and build moodboards |
| Sticker Studio | Remove backgrounds and create stickers |
| Design Extractor | Extract colour palettes from images |
| Remix Lab | Compose and transform visuals |

## `~/features`

- Global visual discovery with relevance ranking.
- Multi-provider image search and attribution.
- Guest-first browsing and creative tools.
- Interactive drag-and-drop canvas.
- Wallpaper and device previews.
- Image uploads and exports.
- Local drafts and optional account synchronization.
- Community publishing and content moderation.

## `~/stack`

<p align="center">
  <img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,nodejs,postgres,prisma,vercel" />
</p>

**Core:** Next.js · React · TypeScript · Tailwind CSS

**Backend:** Node.js · PostgreSQL · Prisma

**Creative:** Konva · ONNX Runtime · Image Processing

**Infrastructure:** Vercel · Cloudinary · GitHub Actions

## `~/run-locally`

```bash
git clone https://github.com/lelixn/vyn.git
cd vyn

npm ci

cp .env.example .env

# Configure your local environment
npm run db:generate
npm run db:deploy
npm run db:seed

npm run dev
```

Open `http://localhost:3000`.

See [Deployment Guide](docs/DEPLOYMENT.md) for production setup.

## `~/architecture`

```text
vyn/
├── src/
│   ├── app/          # Routes and API
│   ├── components/   # UI components
│   ├── lib/          # Core services
│   └── ...
├── prisma/           # Schema and migrations
├── docs/             # Project documentation
├── tests/            # Automated tests
└── .github/          # CI and community files
```

## `~/contribute`

VYN is open source. Contributions, experiments, bug reports and ideas are welcome.

- Read [CONTRIBUTING.md](CONTRIBUTING.md).
- Browse [open issues](https://github.com/lelixn/vyn/issues).
- Join [Discussions](https://github.com/lelixn/vyn/discussions).
- Submit a pull request.

## `~/roadmap`

- [x] Visual discovery foundation
- [x] Creative studio foundation
- [x] Guest-first experience
- [ ] Improve global search relevance
- [ ] Expand creative tools
- [ ] Community and creator ecosystem
- [ ] Public API and extensions

## `~/license`

MIT License. See [LICENSE](LICENSE).

---

<p align="center">
  <strong>VYN.</strong>
  <br />
  <sub>Made for the curious. Open to everyone.</sub>
  <br /><br />
  <a href="https://github.com/lelixn/vyn">Repository</a> ·
  <a href="https://github.com/lelixn/vyn/discussions">Community</a> ·
  <a href="https://github.com/lelixn/vyn/issues">Issues</a>
</p>
