import { useEffect } from 'react';

export interface SEOProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalUrl?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogType?: string;
  ogUrl?: string;
  ogImage?: string;
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  structuredData?: Record<string, unknown>;
}

/**
 * Custom React hook to inject and update standard SEO meta tags,
 * Open Graph tags, Twitter card tags, and JSON-LD structured data.
 */
export function useSEOMeta(props: SEOProps) {
  useEffect(() => {
    // 1. Update Document Title
    const originalTitle = document.title;
    document.title = props.title;

    // Helper to create or update meta tags
    const setMetaTag = (attrName: 'name' | 'property', attrValue: string, content: string) => {
      let element = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attrName, attrValue);
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    // 2. Standard Primary Meta Tags
    setMetaTag('name', 'description', props.description);
    if (props.keywords) {
      setMetaTag('name', 'keywords', props.keywords);
    }
    setMetaTag('name', 'robots', 'index, follow');

    // 3. Open Graph Meta Tags
    setMetaTag('property', 'og:title', props.ogTitle || props.title);
    setMetaTag('property', 'og:description', props.ogDescription || props.description);
    setMetaTag('property', 'og:type', props.ogType || 'website');
    setMetaTag('property', 'og:site_name', 'School-Connect');
    if (props.ogUrl || props.canonicalUrl) {
      setMetaTag('property', 'og:url', props.ogUrl || props.canonicalUrl || window.location.href);
    }
    if (props.ogImage) {
      setMetaTag('property', 'og:image', props.ogImage);
    }

    // 4. Twitter Card Meta Tags
    setMetaTag('name', 'twitter:card', props.twitterCard || 'summary_large_image');
    setMetaTag('name', 'twitter:title', props.twitterTitle || props.ogTitle || props.title);
    setMetaTag('name', 'twitter:description', props.twitterDescription || props.ogDescription || props.description);

    // 5. Canonical Link Tag
    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (props.canonicalUrl) {
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.setAttribute('href', props.canonicalUrl);
    }

    // 6. JSON-LD Structured Data
    let scriptTag: HTMLScriptElement | null = null;
    if (props.structuredData) {
      scriptTag = document.createElement('script');
      scriptTag.type = 'application/ld+json';
      scriptTag.id = 'seo-structured-data';
      scriptTag.textContent = JSON.stringify(props.structuredData);
      document.head.appendChild(scriptTag);
    }

    // Cleanup when component unmounts
    return () => {
      document.title = originalTitle;
      if (scriptTag && scriptTag.parentNode) {
        scriptTag.parentNode.removeChild(scriptTag);
      }
    };
  }, [
    props.title,
    props.description,
    props.keywords,
    props.canonicalUrl,
    props.ogTitle,
    props.ogDescription,
    props.ogType,
    props.ogUrl,
    props.ogImage,
    props.twitterCard,
    props.twitterTitle,
    props.twitterDescription,
    props.structuredData,
  ]);
}
