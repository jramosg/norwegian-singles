import type { Locale } from '../types';

/**
 * Localized verbatim Amazon Associates Operating Agreement Section 5
 * disclosure statements, shared across all affiliate-rendering components
 * so each component is self-contained.
 */
export const amazonDisclosure: Record<Locale, string> = {
  en: 'As an Amazon Associate I earn from qualifying purchases. You pay the same price.',
  es: 'Como afiliado de Amazon, obtengo ingresos por compras que cumplen los requisitos. Tú pagas el mismo precio.',
  ko: 'Amazon Associates 활동을 통해 적격 구매에서 수수료를 받을 수 있으며 구매 가격은 동일합니다.',
  de: 'Als Amazon-Partner verdiene ich an qualifizierten Verkäufen. Du zahlst denselben Preis.',
  fr: 'En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises. Le prix reste identique pour toi.',
  it: 'In qualità di Affiliato Amazon ricevo un guadagno dagli acquisti idonei. Per te il prezzo non cambia.',
  'pt-BR':
    'Como associado da Amazon, recebo por compras qualificadas. Você paga o mesmo preço.',
};

export function getAmazonDisclosure(locale: Locale): string {
  return amazonDisclosure[locale];
}
