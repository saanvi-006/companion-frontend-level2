import ReactMarkdown from "react-markdown";

/** AI output is untrusted: no raw HTML, and no images (a remote image can leak data). */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-2 break-words [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_ul]:list-disc [&_ul]:pl-5">
      <ReactMarkdown
        disallowedElements={["img"]}
        components={{
          a: ({ href, children }) => (
            <a
              href={href}
              title={href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
