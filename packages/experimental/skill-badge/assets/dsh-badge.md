# AIS Badge

Add the official “powered by AIS” badge without recreating or restyling it.

## Assets

- Local PNG: [`dsh-badge.png`](dsh-badge.png), 726×120 source image; render at 121×20
- Shields.io image URL: `https://img.shields.io/badge/powered_by-AIS-111111?style=flat-square`

## Markdown

Use this badge in Markdown:

```markdown
![](https://img.shields.io/badge/powered_by-AIS-111111?style=flat-square)
```

## Usage rules

- For GitHub or GitLab Markdown, use the Shields.io URL. Link it only when the user supplies a project URL.
- For Feishu and other systems that import remote images unreliably, upload `dsh-badge.png` from this skill directory instead of generating another badge.
- Preserve the badge's 121×20 dimensions and aspect ratio.
- Place the badge at the end of the attributed document or section unless the user specifies another position.
- Do not substitute another color, logo, or label.
