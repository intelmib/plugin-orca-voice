// O que o Piper precisa em cada sistema: um Python portátil e os pacotes do PyPI, com versão fixa.
// Os `sha256` vêm do SHA256SUMS da versão do Python e do PyPI.
export type Download = { url: string; sha256: string }

export const PIPER_VERSION = '1.9.2'

export const PIPER_PACKAGES: Record<string, { python: Download; wheels: Download[] }> = {
  'linux-x64': {
    python: {
      url: 'https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.13.18%2B20261215-x86_64-unknown-linux-gnu-install_only_stripped.tar.gz',
      sha256: 'ff74eb4cbfedf13968cb04545b4626bbcd1c05bf976f7dbaa625cb5143ef44b7'
    },
    wheels: [
      {
        url: 'https://files.pythonhosted.org/packages/3d/45/fc821cfc3d380a754f7056aebbaf89d3b836130466842d29870e347c8dd3/piper_tts-1.9.2-cp39-abi3-manylinux_2_17_x86_64.manylinux2014_x86_64.manylinux_2_28_x86_64.whl',
        sha256: 'd6a62533362dc536efba5a71723a53c12676466904bea0ffe0d9e731b2e212a5'
      },
      {
        url: 'https://files.pythonhosted.org/packages/92/74/1f7c51522822e93aa91f633ebcd75688e2deebeca5901b2e6da8a8c5ad7c/onnxruntime-1.32.0-cp313-cp313-manylinux_2_28_x86_64.whl',
        sha256: '02ea12a28c069ea8510093d95a7f6ff8126bfd9fc5c0d3381c03b80fb2b424ba'
      },
      {
        url: 'https://files.pythonhosted.org/packages/40/d6/68dd5a83914bbcaf32b3165993f7955979916708cb0156d1e28231e18803/numpy-2.5.5-cp313-cp313-manylinux_2_27_x86_64.manylinux_2_28_x86_64.whl',
        sha256: '824025655df929268bfe6b47ed91a00d14209a6f760847cf150be446829e1ce4'
      },
      {
        url: 'https://files.pythonhosted.org/packages/9a/70/875f4a23bfc4731703a5835487d0d2fb999031bd415e7d17c0ae615c18b7/pathvalidate-3.3.1-py3-none-any.whl',
        sha256: '5263baab691f8e1af96092fa5137ee17df5bdfbd6cff1fcac4d6ef4bc2e1735f'
      },
      {
        url: 'https://files.pythonhosted.org/packages/e6/7f/bcc7654037a71c703a330be75a85a76b0b548c8d0edbfe092a662d268724/flatbuffers-26.12.11-py3-none-any.whl',
        sha256: 'd66fbef33012bcb895eed8254f91ced8c3d5ef4ed6019ae3fe96195edd53e6b3'
      },
      {
        url: 'https://files.pythonhosted.org/packages/ba/7b/5504f91c9c2733f693d7759e50ede5d27119d4da7e5836c46d3b5ff81d56/packaging-26.4-py3-none-any.whl',
        sha256: '81383611a09c1bc0b08b76e0fd5829d7c6824c65b27a6aee339da133f4233ea2'
      },
      {
        url: 'https://files.pythonhosted.org/packages/75/4d/b7a3fe939b2401acba4492e7b19881c001cc3de7a2e500147cb7832b880c/protobuf-7.37.1-cp310-abi3-manylinux2014_x86_64.whl',
        sha256: 'bd78ca54d30a0569dafd4230d20891906145c06a98343e83bf71b186fca81417'
      }
    ]
  },
  'linux-arm64': {
    python: {
      url: 'https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.13.18%2B20261215-aarch64-unknown-linux-gnu-install_only_stripped.tar.gz',
      sha256: '6ba18019c976442543df14609e3c8d32943a85dff417900cea3fc9290a61748d'
    },
    wheels: [
      {
        url: 'https://files.pythonhosted.org/packages/27/b7/0a071d42471e7bcda79338d5277fe7a7bbb1bd3d47f5df5e4b2a471274e3/piper_tts-1.9.2-cp39-abi3-manylinux_2_17_aarch64.manylinux2014_aarch64.manylinux_2_28_aarch64.whl',
        sha256: '1105913940446b371c4561a2ddbb06b13aacacaa60cffb1301a2ac982780545e'
      },
      {
        url: 'https://files.pythonhosted.org/packages/96/c7/26be6be3ebe42597a521645a7bb18701ce0716af87af0cd2c9281d2e84a5/onnxruntime-1.32.0-cp313-cp313-manylinux_2_28_aarch64.whl',
        sha256: '54d02baff2df38777b4c3cc7af326406fe8b8a48f54720f4c446d2d327920a79'
      },
      {
        url: 'https://files.pythonhosted.org/packages/57/06/de83b859944409bb9058bc6110581a3d7fc1f54d6df1222744911d7f6b19/numpy-2.5.5-cp313-cp313-manylinux_2_27_aarch64.manylinux_2_28_aarch64.whl',
        sha256: 'ae2b8285d0b4eed24739c3ca9ec0fa424a0247489c01e1d5fe2815a599e11d33'
      },
      {
        url: 'https://files.pythonhosted.org/packages/9a/70/875f4a23bfc4731703a5835487d0d2fb999031bd415e7d17c0ae615c18b7/pathvalidate-3.3.1-py3-none-any.whl',
        sha256: '5263baab691f8e1af96092fa5137ee17df5bdfbd6cff1fcac4d6ef4bc2e1735f'
      },
      {
        url: 'https://files.pythonhosted.org/packages/e6/7f/bcc7654037a71c703a330be75a85a76b0b548c8d0edbfe092a662d268724/flatbuffers-26.12.11-py3-none-any.whl',
        sha256: 'd66fbef33012bcb895eed8254f91ced8c3d5ef4ed6019ae3fe96195edd53e6b3'
      },
      {
        url: 'https://files.pythonhosted.org/packages/ba/7b/5504f91c9c2733f693d7759e50ede5d27119d4da7e5836c46d3b5ff81d56/packaging-26.4-py3-none-any.whl',
        sha256: '81383611a09c1bc0b08b76e0fd5829d7c6824c65b27a6aee339da133f4233ea2'
      },
      {
        url: 'https://files.pythonhosted.org/packages/0b/b6/abbc80fa6221c7fd927a65eb7b2e1b2796532f0f275f9af2a43f9dcef36c/protobuf-7.37.1-cp310-abi3-manylinux2014_aarch64.whl',
        sha256: 'c494ba8431716cae99d878cf5c7bacb778e4037b0da3c9b060e93e799705801b'
      }
    ]
  },
  'win32-x64': {
    python: {
      url: 'https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.13.18%2B20261215-x86_64-pc-windows-msvc-install_only_stripped.tar.gz',
      sha256: '8eeb270d51cc9cd544cb6c314719f170b251859b61016ec7915494d016ef5932'
    },
    wheels: [
      {
        url: 'https://files.pythonhosted.org/packages/2e/22/61932d4cc8cd39fe970a7ede457e32babee43bbc2b0ace51e235456ddb57/piper_tts-1.9.2-cp39-abi3-win_amd64.whl',
        sha256: '0c89e953a9a8dd43fbac1137774607a6d8dc41364575c8ac743e17f5b1ff526c'
      },
      {
        url: 'https://files.pythonhosted.org/packages/6f/ee/a776ccc71ba54de3739c20c7c815d9695c55db1d08e2b3c621452676c23f/onnxruntime-1.32.0-cp313-cp313-win_amd64.whl',
        sha256: 'c7f9aa98036ba2a47aa041a4a8c6d0a1f7bfe1bde44c131dcd15ce334f2f148d'
      },
      {
        url: 'https://files.pythonhosted.org/packages/45/74/bb9161943fb65caf24e4bb04c788f5c7815e6cb78ac595e7f46781033c82/numpy-2.5.5-cp313-cp313-win_amd64.whl',
        sha256: 'e0608d1585557b68dcb6a70a41654f7536567960afad79d91752d2863b242b68'
      },
      {
        url: 'https://files.pythonhosted.org/packages/9a/70/875f4a23bfc4731703a5835487d0d2fb999031bd415e7d17c0ae615c18b7/pathvalidate-3.3.1-py3-none-any.whl',
        sha256: '5263baab691f8e1af96092fa5137ee17df5bdfbd6cff1fcac4d6ef4bc2e1735f'
      },
      {
        url: 'https://files.pythonhosted.org/packages/e6/7f/bcc7654037a71c703a330be75a85a76b0b548c8d0edbfe092a662d268724/flatbuffers-26.12.11-py3-none-any.whl',
        sha256: 'd66fbef33012bcb895eed8254f91ced8c3d5ef4ed6019ae3fe96195edd53e6b3'
      },
      {
        url: 'https://files.pythonhosted.org/packages/ba/7b/5504f91c9c2733f693d7759e50ede5d27119d4da7e5836c46d3b5ff81d56/packaging-26.4-py3-none-any.whl',
        sha256: '81383611a09c1bc0b08b76e0fd5829d7c6824c65b27a6aee339da133f4233ea2'
      },
      {
        url: 'https://files.pythonhosted.org/packages/42/58/ad17a11e101083565f338e9d21aa31bff4a10a81cbfec25f3dc6153bee11/protobuf-7.37.1-cp310-abi3-win_amd64.whl',
        sha256: '95e9203bdda228df098d4edee78602d00d31939189cddebd488e2c3990834cc8'
      }
    ]
  }
}
