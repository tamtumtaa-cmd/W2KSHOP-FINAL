W2KSHOP Admin

This is a lightweight admin server to upload images and manage the site's content JSON.

Setup

1. From the project root run:

```powershell
cd admin
npm init -y
npm install express multer cors body-parser fs-extra
node server.js
```

2. Server runs on port 3000 by default. Open http://localhost:3000/admin/index.html to access the admin UI.

How it works

- Upload images using the Upload form. Uploaded files are stored in `items/uploads/` and the API returns the path to use as thumbnail/photo.
- Use Add Project to insert a new project (id, title, thumbnail path, project page path). The server updates `data/content.json`.
- Use Add Exhibition to insert exhibitions.
- Use Add Project Photo to add photos to a project's gallery (the project page will render them automatically via the client-side renderer in `data/render.js`).

Notes

- The site pages are now rendered from `data/content.json` by `data/render.js`. This keeps the layout consistent and allows the admin server to update content without manually editing HTML.
- Uploaded images are not resized by the server; the front-end CSS keeps them fitting the grid using `object-fit: cover` so layout doesn't break.
- For production, serve the site (static files) from a standard static host and run the admin server on the server where you can write files, or adapt the admin to use a remote storage/API.
