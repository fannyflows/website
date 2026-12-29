/** Shared SEO helpers for custom landing-style pages. */

export const SITE = 'https://fannyflows.dev';

export type FaqItem = {
	question: string;
	answer: string;
};

export function breadcrumbList(
	items: { name: string; path: string }[],
): Record<string, unknown> {
	return {
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: item.name,
			item: `${SITE}${item.path}`,
		})),
	};
}

export function faqPage(faqs: FaqItem[]): Record<string, unknown> {
	return {
		'@type': 'FAQPage',
		mainEntity: faqs.map((faq) => ({
			'@type': 'Question',
			name: faq.question,
			acceptedAnswer: {
				'@type': 'Answer',
				text: faq.answer,
			},
		})),
	};
}

export function webPage(opts: {
	pathname: string;
	name: string;
	description: string;
	faqs?: FaqItem[];
}): Record<string, unknown>[] {
	const url = `${SITE}${opts.pathname}`;
	const nodes: Record<string, unknown>[] = [
		{
			'@type': 'WebPage',
			'@id': `${url}#webpage`,
			url,
			name: opts.name,
			description: opts.description,
			isPartOf: {
				'@type': 'WebSite',
				name: 'Fanny Flows',
				url: `${SITE}/`,
			},
			about: {
				'@type': 'SoftwareApplication',
				name: 'Fanny Flows',
				alternateName: 'fanny',
				url: `${SITE}/`,
				applicationCategory: 'DeveloperApplication',
				operatingSystem: 'Flutter',
				offers: {
					'@type': 'Offer',
					price: '0',
					priceCurrency: 'USD',
				},
			},
		},
	];
	if (opts.faqs?.length) {
		nodes.push(faqPage(opts.faqs));
	}
	return nodes;
}
