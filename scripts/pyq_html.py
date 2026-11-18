"""Protect literal less-than signs in TeX before feeding source HTML to HTMLParser.

HTMLParser otherwise treats e.g. $B<C<A$ as an HTML start tag and drops the
rest of the option. Real HTML tags embedded in math, such as <br>, stay intact.
"""
import re

_MATH = re.compile(r'(\$\$|\$)(?!\$)(.*?)(?<!\$)\1', re.S)
_TAG = re.compile(r'</?(?:p|div|br|span|b|strong|i|em|sub|sup|table|tbody|thead|tr|td|th|img|mathml|mathmlword|math|mjx-container|svg|style|script)(?:\s+[^<>]*?)?\s*/?>', re.I)


def escape_math_less_than(source):
    # This malformed upstream fragment cannot be safely reconstructed here.
    if '< p=' in (source or ''):
        return source
    def math(match):
        body = match.group(2)
        output = []
        index = 0
        while index < len(body):
            if body[index] == '<':
                tag = _TAG.match(body, index)
                if tag:
                    output.append(tag.group(0))
                    index = tag.end()
                    continue
                output.append('&lt;')
            else:
                output.append(body[index])
            index += 1
        return match.group(1) + ''.join(output) + match.group(1)
    return _MATH.sub(math, source or '')
