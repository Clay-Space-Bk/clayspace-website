/* Generated from tokens.json by build.mjs — do not edit.
   Brand Exploration R3 (direction locked). Hex values sampled from the deck artwork — the deck itself carries no hex list. */
export declare const tokens: {
	readonly orange: string;
	readonly cream: string;
	readonly oxblood: string;
	readonly ochre: string;
	readonly green: string;
	readonly brown: string;
	readonly aubergine: string;
	readonly orangeLight: string;
	readonly butter: string;
	readonly pink: string;
	readonly lavender: string;
	readonly blue: string;
	readonly olive: string;
	readonly wine: string;
	readonly navy: string;
	readonly taupe: string;
	readonly classesGround: string;
	readonly heroBacking: string;
	readonly formFill: string;
	readonly ok: string;
	readonly warn: string;
	readonly bad: string;
	readonly okFill: string;
	readonly warnFill: string;
	readonly badFill: string;
	readonly accentFill: string;
	readonly okEdge: string;
	readonly warnEdge: string;
	readonly badEdge: string;
	readonly accentEdge: string;
	readonly ff: string;
	readonly trackLabel: string;
	readonly radiusCard: string;
	readonly radiusInteractive: string;
	readonly oxbloodA12: string;
	readonly oxbloodA15: string;
	readonly oxbloodA18: string;
	readonly oxbloodA22: string;
	readonly oxbloodA28: string;
	readonly oxbloodA35: string;
	readonly oxbloodA45: string;
	readonly oxbloodA50: string;
	readonly oxbloodA58: string;
	readonly oxbloodA60: string;
	readonly creamA72: string;
	readonly creamA90: string;
	readonly heroBackingA75: string;
};

export declare const tokensDark: {
	readonly ok: string;
	readonly warn: string;
	readonly bad: string;
	readonly okFill: string;
	readonly warnFill: string;
	readonly badFill: string;
	readonly accentFill: string;
	readonly okEdge: string;
	readonly warnEdge: string;
	readonly badEdge: string;
	readonly accentEdge: string;
};

export type TokenName = keyof typeof tokens;
export declare function cssVar(name: TokenName): string;
