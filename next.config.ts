import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	cacheComponents: true,
	partialPrefetching: false,
	serverExternalPackages: [
		"fluent-ffmpeg",
		"ffmpeg-static",
		"@ffprobe-installer/ffprobe",
	],
	outputFileTracingIncludes: {
		"/game": [
			"./node_modules/ffmpeg-static/**/*",
			"./node_modules/@ffprobe-installer/**/*",
		],
	},
};

export default nextConfig;
