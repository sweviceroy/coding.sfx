declare module 'play-sound' {
	interface PlaySoundPlayer {
		play(
			what: string,
			callback?: (err: Error | null) => void
		): void;
	}

	interface PlaySoundFactory {
		(options?: Record<string, unknown>): PlaySoundPlayer;
	}

	const player: PlaySoundFactory;
	export = player;
}