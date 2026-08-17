# Hyprland Monitors

A Vicinae extension for managing monitor configurations in Hyprland. Easily adjust monitor settings including resolution, refresh rate, scaling, rotation, and positioning.

## Features

- **Resolution & Refresh Rate**: Change resolution and refresh rate from available modes
- **Display Scaling**: Adjust UI scaling
- **Monitor Rotation**: Rotate displays
- **Positioning**: Position monitors relative to each other (Primary, Left, Right, Above, Below)


## Commands

- **Monitor Settings**: Opens monitor settings and lets you configure displays
- **Configure active monitor**: Opens the active monitor configuration flow directly


## Persisted Configuration

Monitor changes are always persisted to `~/.config/hypr/monitors.lua` using Hyprland's Lua configuration API. Rules written by the extension are marked as managed by Vicinae and updated in place.

## Requirements

- Hyprland window manager must be installed and running
- A Hyprland Lua configuration that loads `hypr.monitors`

## Development

```bash
npm install
npm run dev    # Development mode
npm run build  # Production bundle
```

## License

MIT
