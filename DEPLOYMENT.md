# Pathfinding Simulator - Deployment Guide

## About This Project
A 3D Pathfinding Simulator built with React, Three.js, and modern web technologies.

## Prerequisites
- Node.js 18.x or higher
- Git

## Local Development

### Setup
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```
The app will start on `http://localhost:3000`

### Build for Production
```bash
npm run build
```

### Run Production Build Locally
```bash
npm start
```

## Deployment on Render

### Method 1: Using render.yaml (Recommended)

1. **Push your code to GitHub**
   ```bash
   git add .
   git commit -m "Prepare for Render deployment"
   git push origin main
   ```

2. **Create a new service on Render**
   - Go to [render.com](https://render.com)
   - Click "New +"
   - Select "Web Service"
   - Connect your GitHub repository
   - Render will automatically detect the `render.yaml` file

3. **Deploy**
   - Click "Create Web Service"
   - Render will automatically:
     - Install dependencies (`npm install`)
     - Build the React app (`npm run build`)
     - Start the production server (`npm start`)

### Method 2: Manual Configuration

If not using render.yaml:

1. Create a new Web Service on Render
2. Connect your GitHub repository
3. Configure the following:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Runtime:** Node 18

## Environment Variables

Currently, no environment variables are required for basic functionality. 

To add environment variables:
1. Go to your service on Render
2. Click "Environment"
3. Add your variables

## Troubleshooting

### Build Fails
- Check that `package.json` has the correct scripts
- Ensure all dependencies are listed in `package.json`
- Check Render logs for detailed error messages

### App Shows Blank Page
- Clear browser cache (Ctrl+Shift+Delete)
- Check browser console for JavaScript errors
- Verify the build was successful in Render logs

### Port Issues
- Render automatically assigns a PORT via environment variable
- The `server.js` uses `process.env.PORT || 3000`

## Project Structure
```
.
├── public/          # Static files
├── src/             # React components
├── build/           # Production build (created after npm run build)
├── package.json     # Node dependencies and scripts
├── server.js        # Express server for production
└── render.yaml      # Render deployment configuration
```

## Notes

- The Flask-related files (requirements.txt) are not needed for this React application
- The production server uses Express to serve the React build
- All routes are handled by React Router through index.html
- The app is completely client-side after deployment

## Support

For issues with Render deployment, visit [Render Documentation](https://render.com/docs)
