import type { APIRoute } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";
import { getPostSlug } from "@/utils/getPostPaths";
import { postFilter } from "@/utils/postFilter";
import config from "@/config";
import {
  POSTCARD_COLORS,
  createAirmailBorderSvg,
  createCornerRubberStamp,
  createPostcardSignature,
  createStampAndPostmarkBlock,
  renderPostcardOgPng,
  truncateVisual,
  visualLength,
} from "@/utils/og";

export async function getStaticPaths() {
  if (!config.features.dynamicOgImage) {
    return [];
  }

  const posts = await getCollection("posts").then(p =>
    p.filter(post => postFilter(post) && !post.data.ogImage)
  );

  return posts.map(post => ({
    params: { slug: getPostSlug(post.id, post.filePath) },
    props: post,
  }));
}

function formatPostcardDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export const GET: APIRoute = async ({ props, url }) => {
  if (!config.features.dynamicOgImage) {
    return new Response(null, { status: 404, statusText: "Not found" });
  }

  const post = props as CollectionEntry<"posts">;
  const { title, description, pubDatetime, tags = [] } = post.data;
  const hostname = new URL(config.site.url).hostname;
  const visibleTags = tags.slice(0, 3);
  const formattedDate = formatPostcardDate(pubDatetime);

  const cleanDesc =
    description && description.trim() !== title.trim()
      ? truncateVisual(description.trim(), 66)
      : "";

  const titleVisualLen = visualLength(title);
  const titleFontSize =
    titleVisualLen > 38 ? 50 : titleVisualLen > 24 ? 58 : 66;

  return renderPostcardOgPng(
    ({ handTitleFamily, bodyFamily }) => ({
      key: null,
      type: "div",
      props: {
        style: {
          position: "relative",
          boxSizing: "border-box",
          width: 1200,
          height: 630,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "54px 66px 52px 72px",
          background: POSTCARD_COLORS.paper,
          color: POSTCARD_COLORS.ink,
          fontFamily: bodyFamily,
        },
        children: [
          createAirmailBorderSvg(),
          // Top row: vintage PAR AVION stamp on left + perforated stamp & postmark on right
          {
            type: "div",
            props: {
              style: {
                position: "relative",
                width: "100%",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: { display: "flex", paddingTop: "8px" },
                    children: createCornerRubberStamp(visibleTags, bodyFamily),
                  },
                },
                createStampAndPostmarkBlock(),
              ],
            },
          },
          // Middle handwritten message block
          {
            type: "div",
            props: {
              style: {
                position: "relative",
                display: "flex",
                flexDirection: "column",
                gap: "18px",
                marginTop: "-42px",
                maxWidth: "820px",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      fontFamily: handTitleFamily,
                      fontSize: titleFontSize,
                      fontWeight: 700,
                      lineHeight: 1.28,
                      letterSpacing: "0.015em",
                      color: POSTCARD_COLORS.ink,
                    },
                    children: title,
                  },
                },
                ...(cleanDesc
                  ? [
                      {
                        type: "div",
                        props: {
                          style: {
                            fontFamily: bodyFamily,
                            fontSize: 25,
                            fontWeight: 400,
                            lineHeight: 1.6,
                            color: POSTCARD_COLORS.muted,
                          },
                          children: cleanDesc,
                        },
                      },
                    ]
                  : []),
              ],
            },
          },
          // Bottom postcard footer: domain left, handwritten signature right
          {
            type: "div",
            props: {
              style: {
                position: "relative",
                width: "100%",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      paddingBottom: "6px",
                    },
                    children: [
                      {
                        type: "span",
                        props: {
                          style: {
                            fontFamily: "Google Sans Code",
                            fontSize: 17,
                            fontWeight: 500,
                            color: POSTCARD_COLORS.airmailBlue,
                            letterSpacing: "0.04em",
                          },
                          children: hostname,
                        },
                      },
                    ],
                  },
                },
                createPostcardSignature(formattedDate),
              ],
            },
          },
        ],
      },
    }),
    url,
    `${title}${cleanDesc}${visibleTags.join("")}`
  );
};
