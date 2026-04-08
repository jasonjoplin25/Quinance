#!/bin/bash

# Script to sync IRS forms from Windows D: drive to local project
# Run this whenever you add new forms to D:\irs

echo "🔄 Syncing IRS forms from Windows D: drive..."

# Source and destination paths
WINDOWS_PATH="/mnt/d/irs"
LOCAL_PATH="/home/jason/Quinance/Financial-App/irs-forms"

# Check if Windows path exists
if [ ! -d "$WINDOWS_PATH" ]; then
    echo "❌ Windows D:\irs folder not found at $WINDOWS_PATH"
    echo "Make sure your Windows drive is mounted and the folder exists"
    exit 1
fi

# Create local directory if it doesn't exist
mkdir -p "$LOCAL_PATH"

# Sync files (copy newer files, preserve existing)
echo "📁 Syncing files..."
rsync -av --update "$WINDOWS_PATH/" "$LOCAL_PATH/"

# Count files
WINDOWS_COUNT=$(find "$WINDOWS_PATH" -name "*.pdf" | wc -l)
LOCAL_COUNT=$(find "$LOCAL_PATH" -name "*.pdf" | wc -l)

echo "📊 Sync Summary:"
echo "   Windows D:\irs: $WINDOWS_COUNT PDF files"
echo "   Local copy: $LOCAL_COUNT PDF files"

# Import new forms to database
echo "💾 Importing forms to database..."
cd backend
node import-forms.js

echo "✅ Sync completed successfully!"
echo ""
echo "💡 Your forms are now:"
echo "   - Copied locally to: $LOCAL_PATH"
echo "   - Available in your Tax Agent interface"
echo "   - Ready for editing and saving"