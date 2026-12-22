# Dan Yoo ML/AI Notes

A personal blog on machine learning and AI, with two sections: Demos & Research, and Opinion & Speculation.

It is a static [Astro](https://astro.build) site. Posts are Markdown files in Git, so there is no CMS or database, and GitHub Pages hosts the site for free. The homepage groups posts by section, in place of separate section pages. MDX, React components and notebook rendering are left out until a post needs them.

## Run it

Needs Node 22.23.4 or newer. Run `npm install`, then `npm run dev` to preview at http://localhost:4321.

## Write a post

Create `src/posts/my-post/index.md` and put its images in the same folder. The folder name becomes the address.

```yaml
---
title: My post
description: One sentence for the homepage and link previews.
date: 2026-12-22
section: Demos & Research   # or: Opinion & Speculation
draft: true                 # remove to publish
---
```

Put downloads such as notebooks in `public/` and link them as `/name.ipynb`. A download linked from the post's own folder is not copied to the site.

Drafts appear in `npm run dev` and are left out of the built site. In a public repository, a draft you push can still be read on GitHub, so keep private drafts uncommitted.

## Publish

Push to `main`. GitHub Actions builds the site and deploys it to https://comadan.github.io.

For the first deploy:

1. Make the repository public. GitHub Pages needs that on the free plan.
2. In Settings, then Pages, set the source to GitHub Actions.
3. In the Actions tab, run the Deploy workflow again.
