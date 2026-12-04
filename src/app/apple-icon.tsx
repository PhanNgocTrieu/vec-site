import { ImageResponse } from "next/og";
import { brandColors } from "@/styles/brand-colors";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Home-screen icon: the reduced logo (as the favicon) on white, with padding for rounded corners.
export default function AppleIcon() {
    const dot = (left: number, top: number, d: number, color: string) => (
        <div
            style={{
                position: "absolute",
                left: left - d / 2,
                top: top - d / 2,
                width: d,
                height: d,
                borderRadius: "50%",
                background: color,
            }}
        />
    );

    return new ImageResponse(
        <div
            style={{
                width: "100%",
                height: "100%",
                position: "relative",
                display: "flex",
                background: brandColors.onDark,
            }}
        >
            {dot(90, 90, 52, brandColors.gold)}
            {dot(90, 36, 34, brandColors.navy)}
            {dot(36, 90, 34, brandColors.navy)}
            {dot(144, 90, 34, brandColors.navy)}
            {dot(90, 144, 34, brandColors.navy)}
        </div>,
        size,
    );
}
