import type * as prismic from "@prismicio/client";

type Simplify<T> = { [KeyType in keyof T]: T[KeyType] };


type PickContentRelationshipFieldData<
	TRelationship extends prismic.CustomTypeModelFetchCustomTypeLevel1 | prismic.CustomTypeModelFetchCustomTypeLevel2 | prismic.CustomTypeModelFetchGroupLevel1 | prismic.CustomTypeModelFetchGroupLevel2,
	TData extends Record<string, prismic.AnyRegularField | prismic.GroupField | prismic.NestedGroupField | prismic.SliceZone>,
	TLang extends string
> = |
	// Content relationship fields
	{
		[TSubRelationship in Extract<
			TRelationship["fields"][number], prismic.CustomTypeModelFetchContentRelationshipLevel1
		> as TSubRelationship["id"]]:
			ContentRelationshipFieldWithData<TSubRelationship["customtypes"], TLang>;
	} &
	// Group
	{
		[TGroup in Extract<
			TRelationship["fields"][number], prismic.CustomTypeModelFetchGroupLevel1 | prismic.CustomTypeModelFetchGroupLevel2
		> as TGroup["id"]]:
			TData[TGroup["id"]] extends prismic.GroupField<infer TGroupData>
				? prismic.GroupField<PickContentRelationshipFieldData<TGroup, TGroupData, TLang>>
				: never
	} &
	// Other fields
	{
		[TFieldKey in Extract<TRelationship["fields"][number], string>]:
			TFieldKey extends keyof TData ? TData[TFieldKey] : never;
	};

type ContentRelationshipFieldWithData<
	TCustomType extends readonly (prismic.CustomTypeModelFetchCustomTypeLevel1 | string)[] | readonly (prismic.CustomTypeModelFetchCustomTypeLevel2 | string)[],
	TLang extends string = string
> = {
	[ID in Exclude<TCustomType[number], string>["id"]]:
		prismic.ContentRelationshipField<
			ID,
			TLang,
			PickContentRelationshipFieldData<
				Extract<TCustomType[number], { id: ID }>,
				Extract<prismic.Content.AllDocumentTypes, { type: ID }>["data"],
				TLang
			>
		>
}[Exclude<TCustomType[number], string>["id"]];

/**
 * Item in *form replies → replies*
 */
export interface FormRepliesDocumentDataRepliesItem {
	/**
	 * form field in *form replies → replies*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: Pick the form this reply answers — one row per form
	 * - **API ID Path**: form_replies.replies[].form_type
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	form_type: prismic.SelectField<"contact" | "inquiry" | "newsletter" | "rsvp" | "reserve">;
	
	/**
	 * subject field in *form replies → replies*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Subject line of the email the visitor receives
	 * - **API ID Path**: form_replies.replies[].subject
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	subject: prismic.KeyTextField;
	
	/**
	 * body field in *form replies → replies*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: What the visitor reads. Bold, italic, links and lists are sent; other formatting is not.
	 * - **API ID Path**: form_replies.replies[].body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
}

/**
 * Content for form replies documents
 */
interface FormRepliesDocumentData {
	/**
	 * replies field in *form replies*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: form_replies.replies[]
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	replies: prismic.GroupField<Simplify<FormRepliesDocumentDataRepliesItem>>;
	
	/**
	 * signature field in *form replies*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: Sign-off appended to every reply, whatever the form
	 * - **API ID Path**: form_replies.signature
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	signature: prismic.RichTextField;
}

/**
 * form replies document from Prismic
 *
 * - **API ID**: `form_replies`
 * - **Repeatable**: `false`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type FormRepliesDocument<Lang extends string = string> = prismic.PrismicDocumentWithoutUID<Simplify<FormRepliesDocumentData>, "form_replies", Lang>;

type PageDocumentDataSlicesSlice = HomeHeroSlice | FeaturedPropertiesSlice | PartnersSlice | PhotoBandSlice

/**
 * Content for Page documents
 */
interface PageDocumentData {
	/**
	 * Title field in *Page*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: page.title
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	title: prismic.RichTextField;
	
	/**
	 * Slice Zone field in *Page*
	 *
	 * - **Field Type**: Slice Zone
	 * - **Placeholder**: *None*
	 * - **API ID Path**: page.slices[]
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/slices
	 */
	slices: prismic.SliceZone<PageDocumentDataSlicesSlice>;/**
	 * Meta Title field in *Page*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A title of the page used for social media and search engines
	 * - **API ID Path**: page.meta_title
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_title: prismic.KeyTextField;
	
	/**
	 * Meta Description field in *Page*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A brief summary of the page
	 * - **API ID Path**: page.meta_description
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_description: prismic.KeyTextField;
	
	/**
	 * Meta Image field in *Page*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: page.meta_image
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	meta_image: prismic.ImageField<never>;
}

/**
 * Page document from Prismic
 *
 * - **API ID**: `page`
 * - **Repeatable**: `true`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type PageDocument<Lang extends string = string> = prismic.PrismicDocumentWithUID<Simplify<PageDocumentData>, "page", Lang>;

/**
 * Content for Page media documents
 */
interface PageMediaDocumentData {
	/**
	 * Properties masthead field in *Page media*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: page_media.properties_masthead
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	properties_masthead: prismic.ImageField<never>;
	
	/**
	 * Properties photo band (above the footer) field in *Page media*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: page_media.properties_band
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	properties_band: prismic.ImageField<never>;
}

/**
 * Page media document from Prismic
 *
 * - **API ID**: `page_media`
 * - **Repeatable**: `false`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type PageMediaDocument<Lang extends string = string> = prismic.PrismicDocumentWithoutUID<Simplify<PageMediaDocumentData>, "page_media", Lang>;

/**
 * Content for Person documents
 */
interface PersonDocumentData {
	/**
	 * Name field in *Person*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Matt Howard
	 * - **API ID Path**: person.name
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	name: prismic.KeyTextField;
	
	/**
	 * Designations after the name (optional) field in *Person*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. CCIM
	 * - **API ID Path**: person.credentials
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	credentials: prismic.KeyTextField;
	
	/**
	 * Title field in *Person*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Partner
	 * - **API ID Path**: person.role
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	role: prismic.KeyTextField;
	
	/**
	 * Headshot (square crop) field in *Person*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: person.photo
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	photo: prismic.ImageField<never>;
	
	/**
	 * Email (optional — shown as a link) field in *Person*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. mhoward@roalson.com
	 * - **API ID Path**: person.email
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	email: prismic.KeyTextField;
	
	/**
	 * Phone (optional — ten digits, shown as a link) field in *Person*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. (210) 496-5800
	 * - **API ID Path**: person.phone
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	phone: prismic.KeyTextField;
	
	/**
	 * Texas real estate license number (optional) field in *Person*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. 603462
	 * - **API ID Path**: person.license
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	license: prismic.KeyTextField;
	
	/**
	 * Biography field in *Person*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: Paragraphs; a Heading 2 and a bulleted list for affiliations or education
	 * - **API ID Path**: person.bio
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	bio: prismic.RichTextField;
	
	/**
	 * Placeholder biography — marks the page as a placeholder and keeps it out of search field in *Person*
	 *
	 * - **Field Type**: Boolean
	 * - **Placeholder**: *None*
	 * - **Default Value**: false
	 * - **API ID Path**: person.bio_is_placeholder
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/boolean
	 */
	bio_is_placeholder: prismic.BooleanField;/**
	 * Meta Title field in *Person*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Leave empty to use the name
	 * - **API ID Path**: person.meta_title
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_title: prismic.KeyTextField;
	
	/**
	 * Meta Description field in *Person*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Leave empty to use the name and title
	 * - **API ID Path**: person.meta_description
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_description: prismic.KeyTextField;
	
	/**
	 * Meta Image field in *Person*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: person.meta_image
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	meta_image: prismic.ImageField<never>;
}

/**
 * Person document from Prismic
 *
 * - **API ID**: `person`
 * - **Repeatable**: `true`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type PersonDocument<Lang extends string = string> = prismic.PrismicDocumentWithUID<Simplify<PersonDocumentData>, "person", Lang>;

/**
 * Item in *Property → Highlights*
 */
export interface PropertyDocumentDataHighlightsItem {
	/**
	 * Highlight field in *Property → Highlights*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: One short line each; every line shows on the card. On a past project, this is where its notes go.
	 * - **API ID Path**: property.highlights[].text
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	text: prismic.KeyTextField;
}

/**
 * Item in *Property → Tracts*
 */
export interface PropertyDocumentDataTractsItem {
	/**
	 * Tract field in *Property → Tracts*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Tract 1
	 * - **API ID Path**: property.tracts[].tract_name
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	tract_name: prismic.KeyTextField;
	
	/**
	 * Acres field in *Property → Tracts*
	 *
	 * - **Field Type**: Number
	 * - **Placeholder**: e.g. 0.721
	 * - **API ID Path**: property.tracts[].tract_acres
	 * - **Documentation**: https://prismic.io/docs/fields/number
	 */
	tract_acres: prismic.NumberField;
	
	/**
	 * Status field in *Property → Tracts*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: Available
	 * - **API ID Path**: property.tracts[].tract_status
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	tract_status: prismic.SelectField<"Available" | "Under Contract" | "Sold", "filled">;
}

/**
 * Content for Property documents
 */
interface PropertyDocumentData {
	/**
	 * Property name field in *Property*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Usually the address, e.g. 25331 IH 10 West
	 * - **API ID Path**: property.title
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	title: prismic.KeyTextField;
	
	/**
	 * Category field in *Property*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: Which Properties section this listing belongs to
	 * - **API ID Path**: property.category
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	category: prismic.SelectField<"Improved" | "Land — SA Metro & Surrounding" | "Land — Out of San Antonio">;
	
	/**
	 * Status field in *Property*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: Sold listings move to Past Projects and leave search results
	 * - **Default Value**: Available
	 * - **API ID Path**: property.status
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	status: prismic.SelectField<"Available" | "Under Contract" | "Sold", "filled">;
	
	/**
	 * Show on the site as field in *Property*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: Past project: moves to Past Projects at the bottom of Properties, with photo, address and bullets only (no price, no package, no link). Archived: hidden everywhere on the site.
	 * - **API ID Path**: property.listing_state
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	listing_state: prismic.SelectField<"Listed" | "Past project" | "Archived">;
	
	/**
	 * New listing field in *Property*
	 *
	 * - **Field Type**: Boolean
	 * - **Placeholder**: *None*
	 * - **Default Value**: false
	 * - **API ID Path**: property.is_new
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/boolean
	 */
	is_new: prismic.BooleanField;
	
	/**
	 * Order within its section (lowest first; empty sorts last) field in *Property*
	 *
	 * - **Field Type**: Number
	 * - **Placeholder**: e.g. 1
	 * - **API ID Path**: property.order
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/number
	 */
	order: prismic.NumberField;
	
	/**
	 * Size line field in *Property*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: The line above the name on the card, e.g. Up to 16,700 SF — or 13.33 acres
	 * - **API ID Path**: property.size_label
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	size_label: prismic.KeyTextField;
	
	/**
	 * Feature image field in *Property*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: property.feature_image
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	feature_image: prismic.ImageField<never>;
	
	/**
	 * Highlights field in *Property*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: property.highlights[]
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	highlights: prismic.GroupField<Simplify<PropertyDocumentDataHighlightsItem>>;
	
	/**
	 * Property package (PDF) field in *Property*
	 *
	 * - **Field Type**: Link to Media
	 * - **Placeholder**: Upload the package PDF — it opens in the browser from the property page
	 * - **API ID Path**: property.package_pdf
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/link-to-media
	 */
	package_pdf: prismic.LinkToMediaField<prismic.FieldState, never>;
	
	/**
	 * Aerial Map link (Land ID share URL) field in *Property*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: https://id.land/maps/<id>/share
	 * - **API ID Path**: property.aerial_map_url
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	aerial_map_url: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
	
	/**
	 * Map pin field in *Property*
	 *
	 * - **Field Type**: GeoPoint
	 * - **Placeholder**: *None*
	 * - **API ID Path**: property.location
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/geopoint
	 */
	location: prismic.GeoPointField;/**
	 * Offered for field in *Property*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **API ID Path**: property.transaction_type
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	transaction_type: prismic.SelectField<"Sale" | "Lease" | "Sale or Lease">;
	
	/**
	 * Total price field in *Property*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. $1,250,000 — or Contact Broker
	 * - **API ID Path**: property.total_price
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	total_price: prismic.KeyTextField;
	
	/**
	 * Price per SF or acre field in *Property*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Include the unit, e.g. $8.50 / SF or $375,000 / acre
	 * - **API ID Path**: property.price_per_unit
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	price_per_unit: prismic.KeyTextField;
	
	/**
	 * Total building SF field in *Property*
	 *
	 * - **Field Type**: Number
	 * - **Placeholder**: e.g. 16700
	 * - **API ID Path**: property.size_total_sf
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/number
	 */
	size_total_sf: prismic.NumberField;
	
	/**
	 * Office SF field in *Property*
	 *
	 * - **Field Type**: Number
	 * - **Placeholder**: e.g. 1340
	 * - **API ID Path**: property.size_office_sf
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/number
	 */
	size_office_sf: prismic.NumberField;
	
	/**
	 * Retail SF field in *Property*
	 *
	 * - **Field Type**: Number
	 * - **Placeholder**: e.g. 4000
	 * - **API ID Path**: property.size_retail_sf
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/number
	 */
	size_retail_sf: prismic.NumberField;
	
	/**
	 * Warehouse SF field in *Property*
	 *
	 * - **Field Type**: Number
	 * - **Placeholder**: e.g. 2890
	 * - **API ID Path**: property.size_warehouse_sf
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/number
	 */
	size_warehouse_sf: prismic.NumberField;
	
	/**
	 * Total acres field in *Property*
	 *
	 * - **Field Type**: Number
	 * - **Placeholder**: e.g. 2.09
	 * - **API ID Path**: property.acres
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/number
	 */
	acres: prismic.NumberField;
	
	/**
	 * Tracts field in *Property*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: property.tracts[]
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	tracts: prismic.GroupField<Simplify<PropertyDocumentDataTractsItem>>;
	
	/**
	 * Zoning field in *Property*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Zone and jurisdiction, e.g. C-3, City of Boerne
	 * - **API ID Path**: property.zoning
	 * - **Tab**: Details
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	zoning: prismic.KeyTextField;/**
	 * Meta Title field in *Property*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Leave empty to use the property name
	 * - **API ID Path**: property.meta_title
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_title: prismic.KeyTextField;
	
	/**
	 * Meta Description field in *Property*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Leave empty to use the size line and highlights
	 * - **API ID Path**: property.meta_description
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_description: prismic.KeyTextField;
	
	/**
	 * Meta Image field in *Property*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: property.meta_image
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	meta_image: prismic.ImageField<never>;
}

/**
 * Property document from Prismic
 *
 * - **API ID**: `property`
 * - **Repeatable**: `true`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type PropertyDocument<Lang extends string = string> = prismic.PrismicDocumentWithUID<Simplify<PropertyDocumentData>, "property", Lang>;

export type AllDocumentTypes = FormRepliesDocument | PageDocument | PageMediaDocument | PersonDocument | PropertyDocument;

/**
 * Item in *FeaturedProperties → Default → Primary → Featured listings — up to 10, shown in this order; any after the tenth are not shown*
 */
export interface FeaturedPropertiesSliceDefaultPrimaryPropertiesItem {
	/**
	 * Listing field in *FeaturedProperties → Default → Primary → Featured listings — up to 10, shown in this order; any after the tenth are not shown*
	 *
	 * - **Field Type**: Content Relationship
	 * - **Placeholder**: Pick a listing — only listings with a feature image are shown; past projects and archived listings are skipped
	 * - **API ID Path**: featured_properties.default.primary.properties[].property
	 * - **Documentation**: https://prismic.io/docs/fields/content-relationship
	 */
	property: ContentRelationshipFieldWithData<[{"id":"property","fields":["title","status","listing_state","size_label","feature_image",{"id":"highlights","fields":["text"]},"location"]}]>;
}

/**
 * Primary content in *FeaturedProperties → Default → Primary*
 */
export interface FeaturedPropertiesSliceDefaultPrimary {
	/**
	 * Show featured properties — turned off, this whole section is removed from the page field in *FeaturedProperties → Default → Primary*
	 *
	 * - **Field Type**: Boolean
	 * - **Placeholder**: *None*
	 * - **Default Value**: true
	 * - **API ID Path**: featured_properties.default.primary.show_featured
	 * - **Documentation**: https://prismic.io/docs/fields/boolean
	 */
	show_featured: prismic.BooleanField;
	
	/**
	 * Heading — left empty it reads “Featured Properties” field in *FeaturedProperties → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Featured Properties
	 * - **API ID Path**: featured_properties.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	heading: prismic.KeyTextField;
	
	/**
	 * Featured listings — up to 10, shown in this order; any after the tenth are not shown field in *FeaturedProperties → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: featured_properties.default.primary.properties[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	properties: prismic.GroupField<Simplify<FeaturedPropertiesSliceDefaultPrimaryPropertiesItem>>;
	
	/**
	 * Properties button — label. With no label or no link the button is not shown field in *FeaturedProperties → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Properties
	 * - **API ID Path**: featured_properties.default.primary.portfolio_label
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	portfolio_label: prismic.KeyTextField;
	
	/**
	 * Properties button — link. A page on this site can be typed as a path, e.g. /properties field in *FeaturedProperties → Default → Primary*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: /properties
	 * - **API ID Path**: featured_properties.default.primary.portfolio_link
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	portfolio_link: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
}

/**
 * Default variation for FeaturedProperties Slice
 *
 * - **API ID**: `default`
 * - **Description**: Featured listings, one at a time, auto-advancing with a pause control
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type FeaturedPropertiesSliceDefault = prismic.SharedSliceVariation<"default", Simplify<FeaturedPropertiesSliceDefaultPrimary>, never>;

/**
 * Slice variation for *FeaturedProperties*
 */
type FeaturedPropertiesSliceVariation = FeaturedPropertiesSliceDefault

/**
 * FeaturedProperties Shared Slice
 *
 * - **API ID**: `featured_properties`
 * - **Description**: Homepage band: a slideshow of hand-picked listings beside the (reserved) map column
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type FeaturedPropertiesSlice = prismic.SharedSlice<"featured_properties", FeaturedPropertiesSliceVariation>;

/**
 * Item in *HomeHero → Default → Primary → Buttons (the first two are shown; Properties first, then Contact us)*
 */
export interface HomeHeroSliceDefaultPrimaryButtonsItem {
	/**
	 * Label field in *HomeHero → Default → Primary → Buttons (the first two are shown; Properties first, then Contact us)*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Properties
	 * - **API ID Path**: home_hero.default.primary.buttons[].label
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	label: prismic.KeyTextField;
	
	/**
	 * Link — a page on this site can be typed as a path, e.g. /properties field in *HomeHero → Default → Primary → Buttons (the first two are shown; Properties first, then Contact us)*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: /properties
	 * - **API ID Path**: home_hero.default.primary.buttons[].link
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	link: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
}

/**
 * Primary content in *HomeHero → Default → Primary*
 */
export interface HomeHeroSliceDefaultPrimary {
	/**
	 * Hero poster — a wide photo (16:9 or wider). Left empty, the hero is the dark garnet ground field in *HomeHero → Default → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: home_hero.default.primary.poster
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	poster: prismic.ImageField<never>;
	
	/**
	 * Hero video — Vimeo ID (digits only). Plays over the poster field in *HomeHero → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. 123456789
	 * - **API ID Path**: home_hero.default.primary.vimeo_id
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	vimeo_id: prismic.KeyTextField;
	
	/**
	 * Headline — Shift+Enter for a line break field in *HomeHero → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: San Antonio's Commercial Real Estate Experts Since 1983.
	 * - **API ID Path**: home_hero.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	heading: prismic.RichTextField;
	
	/**
	 * Subheading — one sentence under the headline field in *HomeHero → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A placeholder for a sentence to come.
	 * - **API ID Path**: home_hero.default.primary.subheading
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	subheading: prismic.KeyTextField;
	
	/**
	 * Buttons (the first two are shown; Properties first, then Contact us) field in *HomeHero → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: home_hero.default.primary.buttons[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	buttons: prismic.GroupField<Simplify<HomeHeroSliceDefaultPrimaryButtonsItem>>;
}

/**
 * Default variation for HomeHero Slice
 *
 * - **API ID**: `default`
 * - **Description**: Pinned hero (poster image, optional Vimeo clip) with the garnet headline band sliding over it
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type HomeHeroSliceDefault = prismic.SharedSliceVariation<"default", Simplify<HomeHeroSliceDefaultPrimary>, never>;

/**
 * Slice variation for *HomeHero*
 */
type HomeHeroSliceVariation = HomeHeroSliceDefault

/**
 * HomeHero Shared Slice
 *
 * - **API ID**: `home_hero`
 * - **Description**: The top of the homepage: a pinned 528px hero, the RI cutout, and the garnet band with the headline, a one-sentence subheading and two buttons
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type HomeHeroSlice = prismic.SharedSlice<"home_hero", HomeHeroSliceVariation>;

/**
 * Item in *Partners → Default → Primary → Buttons under the body (optional — the design has none; the first two are shown)*
 */
export interface PartnersSliceDefaultPrimaryButtonsItem {
	/**
	 * Label field in *Partners → Default → Primary → Buttons under the body (optional — the design has none; the first two are shown)*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Properties
	 * - **API ID Path**: partners.default.primary.buttons[].label
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	label: prismic.KeyTextField;
	
	/**
	 * Link — a page on this site can be typed as a path, e.g. /properties field in *Partners → Default → Primary → Buttons under the body (optional — the design has none; the first two are shown)*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: /properties
	 * - **API ID Path**: partners.default.primary.buttons[].link
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	link: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
}

/**
 * Item in *Partners → Default → Primary → Partners*
 */
export interface PartnersSliceDefaultPrimaryPartnersItem {
	/**
	 * Partner — their Person page, which supplies the card's name, title, headshot and email. A card whose Person is unpublished is not shown field in *Partners → Default → Primary → Partners*
	 *
	 * - **Field Type**: Content Relationship
	 * - **Placeholder**: *None*
	 * - **API ID Path**: partners.default.primary.partners[].profile
	 * - **Documentation**: https://prismic.io/docs/fields/content-relationship
	 */
	profile: ContentRelationshipFieldWithData<[{"id":"person","fields":["name","role","photo","email"]}]>;
	
	/**
	 * CONTACT goes to (optional override) — mailto:, tel: or a page. Left empty, it mails the Person's email, else /contact field in *Partners → Default → Primary → Partners*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: /contact
	 * - **API ID Path**: partners.default.primary.partners[].contact_link
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	contact_link: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
}

/**
 * Primary content in *Partners → Default → Primary*
 */
export interface PartnersSliceDefaultPrimary {
	/**
	 * Eyebrow — the small label over the partner cards field in *Partners → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Our legacy
	 * - **API ID Path**: partners.default.primary.eyebrow
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	eyebrow: prismic.KeyTextField;
	
	/**
	 * Headline field in *Partners → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: Representing Your Best Interests in Acquisition and Disposition
	 * - **API ID Path**: partners.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	heading: prismic.RichTextField;
	
	/**
	 * Body field in *Partners → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: Roalson Interests was formed in 1983…
	 * - **API ID Path**: partners.default.primary.body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
	
	/**
	 * Buttons under the body (optional — the design has none; the first two are shown) field in *Partners → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: partners.default.primary.buttons[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	buttons: prismic.GroupField<Simplify<PartnersSliceDefaultPrimaryButtonsItem>>;
	
	/**
	 * Partners field in *Partners → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: partners.default.primary.partners[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	partners: prismic.GroupField<Simplify<PartnersSliceDefaultPrimaryPartnersItem>>;
}

/**
 * Default variation for Partners Slice
 *
 * - **API ID**: `default`
 * - **Description**: Partner cards — each one a partner's Person page, which holds the name, role, headshot and email — beside a headline and body copy
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type PartnersSliceDefault = prismic.SharedSliceVariation<"default", Simplify<PartnersSliceDefaultPrimary>, never>;

/**
 * Slice variation for *Partners*
 */
type PartnersSliceVariation = PartnersSliceDefault

/**
 * Partners Shared Slice
 *
 * - **API ID**: `partners`
 * - **Description**: The homepage's "Our Legacy" band: an eyebrow over the partner cards on the left, a headline and body copy on the right
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type PartnersSlice = prismic.SharedSlice<"partners", PartnersSliceVariation>;

/**
 * Primary content in *PhotoBand → Default → Primary*
 */
export interface PhotoBandSliceDefaultPrimary {
	/**
	 * Photo — 3:2 or wider, at least 2880px wide; its bottom edge is kept, the top is cropped. Describe it in the image's alt text, or leave that empty if it is decoration field in *PhotoBand → Default → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: photo_band.default.primary.image
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	image: prismic.ImageField<never>;
}

/**
 * Default variation for PhotoBand Slice
 *
 * - **API ID**: `default`
 * - **Description**: One photo, cropped from the top and anchored to the band's bottom edge
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type PhotoBandSliceDefault = prismic.SharedSliceVariation<"default", Simplify<PhotoBandSliceDefaultPrimary>, never>;

/**
 * Slice variation for *PhotoBand*
 */
type PhotoBandSliceVariation = PhotoBandSliceDefault

/**
 * PhotoBand Shared Slice
 *
 * - **API ID**: `photo_band`
 * - **Description**: A full-width photo band, 240px tall on a phone and growing with the window to 800px at 1280px wide. As the LAST slice on a page it pins while the footer slides up over it. Left empty it is the garnet gradient
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type PhotoBandSlice = prismic.SharedSlice<"photo_band", PhotoBandSliceVariation>;

declare module "@prismicio/client" {
	interface CreateClient {
		(repositoryNameOrEndpoint: string, options?: prismic.ClientConfig): prismic.Client<AllDocumentTypes>;
	}
	
	interface CreateWriteClient {
		(repositoryNameOrEndpoint: string, options: prismic.WriteClientConfig): prismic.WriteClient<AllDocumentTypes>;
	}
	
	interface CreateMigration {
		(): prismic.Migration<AllDocumentTypes>;
	}
	
	namespace Content {
		export type {
			FormRepliesDocument,
			FormRepliesDocumentData,
			FormRepliesDocumentDataRepliesItem,
			PageDocument,
			PageDocumentData,
			PageDocumentDataSlicesSlice,
			PageMediaDocument,
			PageMediaDocumentData,
			PersonDocument,
			PersonDocumentData,
			PropertyDocument,
			PropertyDocumentData,
			PropertyDocumentDataHighlightsItem,
			PropertyDocumentDataTractsItem,
			AllDocumentTypes,
			FeaturedPropertiesSlice,
			FeaturedPropertiesSliceDefaultPrimaryPropertiesItem,
			FeaturedPropertiesSliceDefaultPrimary,
			FeaturedPropertiesSliceVariation,
			FeaturedPropertiesSliceDefault,
			HomeHeroSlice,
			HomeHeroSliceDefaultPrimaryButtonsItem,
			HomeHeroSliceDefaultPrimary,
			HomeHeroSliceVariation,
			HomeHeroSliceDefault,
			PartnersSlice,
			PartnersSliceDefaultPrimaryButtonsItem,
			PartnersSliceDefaultPrimaryPartnersItem,
			PartnersSliceDefaultPrimary,
			PartnersSliceVariation,
			PartnersSliceDefault,
			PhotoBandSlice,
			PhotoBandSliceDefaultPrimary,
			PhotoBandSliceVariation,
			PhotoBandSliceDefault
		}
	}
}