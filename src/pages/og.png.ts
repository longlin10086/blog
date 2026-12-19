import type { APIRoute } from "astro";
import config from "@/config";
import {
  POSTCARD_COLORS,
  createAirmailBorderSvg,
  createCornerRubberStamp,
  createPostcardSignature,
  createStampAndPostmarkBlock,
  renderPostcardOgPng,
} from "@/utils/og";

export const GET: APIRoute = async context => {
  const hostname = new URL(config.site.url).hostname;
  const siteTitle = config.site.description;
  const englishNote = "Code, quiet notes, and occasional detours.";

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
          // Top row: vintage PAR AVION stamp on left + stamp & postmark on right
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
                    children: createCornerRubberStamp([
                      "POST CARD",
                      "PAR AVION",
                    ]),
                  },
                },
                createStampAndPostmarkBlock(),
              ],
            },
          },
          // Middle greeting block (pulled slightly upward to balance stamp height)
          {
            type: "div",
            props: {
              style: {
                position: "relative",
                display: "flex",
                flexDirection: "column",
                gap: "16px",
                marginTop: "-42px",
                maxWidth: "820px",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      fontFamily: handTitleFamily,
                      fontSize: 68,
                      fontWeight: 700,
                      lineHeight: 1.24,
                      letterSpacing: "0.02em",
                      color: POSTCARD_COLORS.ink,
                    },
                    children: siteTitle,
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      fontFamily: "Caveat",
                      fontSize: 36,
                      fontWeight: 400,
                      lineHeight: 1.35,
                      color: POSTCARD_COLORS.muted,
                      letterSpacing: "0.01em",
                    },
                    children: englishNote,
                  },
                },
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
                createPostcardSignature(),
              ],
            },
          },
        ],
      },
    }),
    context.url,
    `${siteTitle}${englishNote}`
  );
};
